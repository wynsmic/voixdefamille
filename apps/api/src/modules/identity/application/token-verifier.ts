import { Inject, Injectable, Logger } from '@nestjs/common';
import { existsSync, readFileSync } from 'fs';
import { decodeJwt, importSPKI, jwtVerify, type KeyLike } from 'jose';
import { ENV } from '../../../config/config.module';
import type { Env } from '../../../config/env';
import type { Principal } from '../domain/user';
import { AccessTokens } from './access-tokens';

export class InvalidTokenError extends Error {}

/**
 * Verifies access tokens issued by this API after a magic-link sign-in and,
 * outside production, RS256 tokens from the test issuer used by local dev,
 * CI and staging e2e. Used by the HTTP guard.
 */
@Injectable()
export class TokenVerifier {
  private readonly logger = new Logger(TokenVerifier.name);
  private testKey?: Promise<KeyLike>;

  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly accessTokens: AccessTokens,
  ) {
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
    try {
      if (this.testKey && issuer === this.env.AUTH_TEST_ISSUER) {
        const { payload } = await jwtVerify(token, await this.testKey, {
          issuer: this.env.AUTH_TEST_ISSUER,
          audience: this.env.AUTH_AUDIENCE,
          algorithms: ['RS256'],
        });
        if (!payload.sub) throw new InvalidTokenError('Token has no subject');
        return {
          sub: payload.sub,
          email: typeof payload.email === 'string' ? payload.email : undefined,
          issuer: 'test',
        };
      }
      return { ...(await this.accessTokens.verify(token)), issuer: 'session' };
    } catch (err) {
      if (err instanceof InvalidTokenError) throw err;
      // Never log the token itself.
      throw new InvalidTokenError((err as Error).message);
    }
  }
}
