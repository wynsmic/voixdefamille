// Mints a JWT accepted by the API when AUTH_TEST_PUBLIC_KEY is configured
// (local dev, CI, staging e2e — never production; the API refuses to boot).
// Generates config/dev-jwt.{key,pub} on first run (gitignored).
//
//   node scripts/mint-dev-token.mjs [--sub mock|localdev] [--email dev@local.test] [--ttl 30d]
//
// Env overrides: AUTH_TEST_PRIVATE_KEY (PEM, e.g. from a CI secret),
// AUTH_TEST_ISSUER, AUTH0_AUDIENCE.
import { generateKeyPairSync } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { SignJWT, importPKCS8 } from 'jose';

const { values: args } = parseArgs({
  options: {
    sub: { type: 'string', default: 'mock|localdev' },
    email: { type: 'string', default: 'dev@local.test' },
    ttl: { type: 'string', default: '30d' },
    quiet: { type: 'boolean', default: false },
  },
});

const configDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'config');
const keyPath = join(configDir, 'dev-jwt.key');
const pubPath = join(configDir, 'dev-jwt.pub');

let privatePem = process.env.AUTH_TEST_PRIVATE_KEY;
if (!privatePem) {
  if (!existsSync(keyPath)) {
    mkdirSync(configDir, { recursive: true });
    const { publicKey, privateKey } = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });
    writeFileSync(keyPath, privateKey, { mode: 0o600 });
    writeFileSync(pubPath, publicKey);
    if (!args.quiet) console.error(`Generated dev keypair: ${keyPath} / ${pubPath}`);
  }
  privatePem = readFileSync(keyPath, 'utf8');
}

const token = await new SignJWT({ email: args.email })
  .setProtectedHeader({ alg: 'RS256' })
  .setSubject(args.sub)
  .setIssuer(process.env.AUTH_TEST_ISSUER ?? 'https://memori.test/')
  .setAudience(process.env.AUTH0_AUDIENCE ?? 'SupApi')
  .setIssuedAt()
  .setExpirationTime(args.ttl)
  .sign(await importPKCS8(privatePem, 'RS256'));

process.stdout.write(token + '\n');
