import { Inject, Injectable } from '@nestjs/common';
import { jwtVerify, SignJWT } from 'jose';
import { ENV } from '../../../config/config.module';
import type { Env } from '../../../config/env';
import type { User } from '../domain/user';

export const ACCESS_TOKEN_TTL_SECONDS = 3600;

/** Short-lived HS256 access tokens issued after sign-in (sub = user id). */
@Injectable()
export class AccessTokens {
  private readonly key: Uint8Array;

  constructor(@Inject(ENV) private readonly env: Env) {
    this.key = new TextEncoder().encode(env.AUTH_JWT_SECRET);
  }

  async issue(user: Pick<User, 'id' | 'email'>): Promise<string> {
    return new SignJWT(user.email ? { email: user.email } : {})
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(user.id)
      .setIssuer(this.env.AUTH_ISSUER)
      .setAudience(this.env.AUTH_AUDIENCE)
      .setIssuedAt()
      .setExpirationTime(`${ACCESS_TOKEN_TTL_SECONDS}s`)
      .sign(this.key);
  }

  /** Throws on any invalid token (signature, issuer, audience, expiry, algorithm). */
  async verify(token: string): Promise<{ sub: string; email?: string }> {
    const { payload } = await jwtVerify(token, this.key, {
      issuer: this.env.AUTH_ISSUER,
      audience: this.env.AUTH_AUDIENCE,
      algorithms: ['HS256'],
    });
    if (!payload.sub) throw new Error('Token has no subject');
    return {
      sub: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : undefined,
    };
  }
}
