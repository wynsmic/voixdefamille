import { Inject, Injectable, Logger } from '@nestjs/common';
import { readFileSync, existsSync } from 'fs';
import {
  createRemoteJWKSet,
  decodeJwt,
  importSPKI,
  jwtVerify,
  type JWTVerifyGetKey,
  type KeyLike,
} from 'jose';
import { ENV } from '../../../config/config.module';
import type { Env } from '../../../config/env';
import type { Principal } from '../domain/user';

export class InvalidTokenError extends Error {}

/**
 * Verifies RS256 access tokens from Auth0 (JWKS) and, outside production,
 * from the test issuer used by local dev, CI and staging e2e.
 * Shared by the HTTP guard and the WebSocket gateway.
 */
@Injectable()
export class TokenVerifier {
  private readonly logger = new Logger(TokenVerifier.name);
  private readonly auth0Keys: JWTVerifyGetKey;
  private testKey?: Promise<KeyLike>;

  constructor(@Inject(ENV) private readonly env: Env) {
    this.auth0Keys = createRemoteJWKSet(new URL('.well-known/jwks.json', env.AUTH0_ISSUER));
    if (env.AUTH_TEST_PUBLIC_KEY) {
      const pem = existsSync(env.AUTH_TEST_PUBLIC_KEY)
        ? readFileSync(env.AUTH_TEST_PUBLIC_KEY, 'utf8')
        : env.AUTH_TEST_PUBLIC_KEY;
      this.testKey = importSPKI(pem, 'RS256');
      this.logger.warn(`Test token issuer enabled (${env.AUTH_TEST_ISSUER}) — non-production only`);
    }
  }

  async verify(token: string | undefined): Promise<Principal> {
    if (!token) throw new InvalidTokenError('Missing token');
    let issuer: string | undefined;
    try {
      issuer = decodeJwt(token).iss;
    } catch {
      throw new InvalidTokenError('Malformed token');
    }
    const useTestKey = this.testKey && issuer === this.env.AUTH_TEST_ISSUER;
    try {
      const { payload } = useTestKey
        ? await jwtVerify(token, await this.testKey!, {
            issuer: this.env.AUTH_TEST_ISSUER,
            audience: this.env.AUTH0_AUDIENCE,
            algorithms: ['RS256'],
          })
        : await jwtVerify(token, this.auth0Keys, {
            issuer: this.env.AUTH0_ISSUER,
            audience: this.env.AUTH0_AUDIENCE,
            algorithms: ['RS256'],
          });
      if (!payload.sub) throw new InvalidTokenError('Token has no subject');
      return {
        sub: payload.sub,
        email: typeof payload.email === 'string' ? payload.email : undefined,
      };
    } catch (err) {
      if (err instanceof InvalidTokenError) throw err;
      // Never log the token itself.
      throw new InvalidTokenError((err as Error).message);
    }
  }
}
