/* eslint-disable @typescript-eslint/no-require-imports */
// Local dev only — mints a JWT the API accepts when AUTH_MOCK_PUBLIC_KEY_PATH
// is set in config/.development.env. Generates an RSA keypair on first run.
// Usage: node scripts/mint-dev-token.js
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');

const configDir = path.join(__dirname, '..', 'config');
const keyPath = path.join(configDir, 'dev-jwt.key');
const pubPath = path.join(configDir, 'dev-jwt.pub');

if (!fs.existsSync(keyPath)) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  fs.writeFileSync(keyPath, privateKey, { mode: 0o600 });
  fs.writeFileSync(pubPath, publicKey);
  console.log(`Generated dev keypair: ${keyPath} / ${pubPath}`);
}

const envFile = fs.readFileSync(
  path.join(configDir, '.development.env'),
  'utf8',
);
const issuer = /^AUTH0_ISSUER=(.+)$/m.exec(envFile)?.[1]?.trim();
const audience = /^AUTH0_AUDIENCE=(.+)$/m.exec(envFile)?.[1]?.trim();

const token = jwt.sign(
  {
    sub: 'mock|localdev',
    email: 'dev@local.test',
  },
  fs.readFileSync(keyPath, 'utf8'),
  {
    algorithm: 'RS256',
    issuer,
    audience,
    expiresIn: '30d',
  },
);

console.log('\nDev token (valid 30 days):\n');
console.log(token);
console.log(
  '\nPut it in client/.env as REACT_APP_MOCK_TOKEN=<token> (with REACT_APP_AUTH_MODE=mock)',
);
