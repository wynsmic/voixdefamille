import { randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { ENV } from '../../../config/config.module';
import type { Env } from '../../../config/env';
import { RateLimitedError, UnauthenticatedError } from '../../../shared/domain/errors';
import {
  LINK_LIMIT_PER_EMAIL,
  LINK_LIMIT_PER_IP,
  LOGIN_LINK_TTL_MS,
  LOGIN_TOKEN_REPOSITORY,
  type LoginTokenRepository,
  MAILER,
  type Mailer,
  normalizeEmail,
  REFRESH_SESSION_REPOSITORY,
  REFRESH_REUSE_GRACE_MS,
  REFRESH_TTL_MS,
  type RefreshSessionRepository,
  safeRedirectPath,
} from '../domain/sign-in';
import { type User, USER_REPOSITORY, type UserRepository } from '../domain/user';
import { ACCESS_TOKEN_TTL_SECONDS, AccessTokens } from './access-tokens';
import { signInEmail } from './sign-in-email';
import { generateOpaqueToken, hashToken } from './opaque-token';

export interface LinkRequest {
  email: string;
  firstname?: string;
  lastname?: string;
  redirectPath?: string;
  requestIp?: string;
}

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
  /** Seconds until the access token expires. */
  expiresIn: number;
}

export interface SignedIn extends SessionTokens {
  user: User;
  redirectPath: string | null;
}

const REJECTED = 'Sign-in link is invalid or has expired';
const SESSION_EXPIRED = 'Session expired — sign in again';

@Injectable()
export class SignInService {
  private readonly logger = new Logger(SignInService.name);

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(LOGIN_TOKEN_REPOSITORY) private readonly loginTokens: LoginTokenRepository,
    @Inject(REFRESH_SESSION_REPOSITORY) private readonly sessions: RefreshSessionRepository,
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(MAILER) private readonly mailer: Mailer,
    private readonly accessTokens: AccessTokens,
  ) {}

  /** Same outcome whether or not the account exists (no enumeration). */
  async requestLink(req: LinkRequest): Promise<void> {
    const email = normalizeEmail(req.email);
    const now = Date.now();
    const [byEmail, byIp] = await Promise.all([
      this.loginTokens.countSince({ email }, new Date(now - LINK_LIMIT_PER_EMAIL.windowMs)),
      req.requestIp
        ? this.loginTokens.countSince(
            { requestIp: req.requestIp },
            new Date(now - LINK_LIMIT_PER_IP.windowMs),
          )
        : Promise.resolve(0),
    ]);
    if (byEmail >= LINK_LIMIT_PER_EMAIL.max || byIp >= LINK_LIMIT_PER_IP.max) {
      throw new RateLimitedError('Too many sign-in links requested — try again later');
    }

    const token = generateOpaqueToken();
    await this.loginTokens.create({
      email,
      tokenHash: hashToken(token),
      firstname: req.firstname?.trim() || undefined,
      lastname: req.lastname?.trim() || undefined,
      redirectPath: safeRedirectPath(req.redirectPath),
      requestIp: req.requestIp,
      expiresAt: new Date(now + LOGIN_LINK_TTL_MS),
    });
    // Fragment: never sent to servers, never in Referer headers.
    const link = `${this.env.WEB_APP_URL.replace(/\/$/, '')}/auth/callback#token=${token}`;
    await this.mailer.send({ to: email, ...signInEmail(link) });
  }

  async verifyLink(token: string): Promise<SignedIn> {
    const consumed = await this.loginTokens.consume(hashToken(token), new Date());
    if (!consumed) throw new UnauthenticatedError(REJECTED);
    const user =
      (await this.users.findByEmail(consumed.email)) ??
      (await this.users.createFromEmail(consumed.email, {
        firstname: consumed.firstname ?? '',
        lastname: consumed.lastname ?? '',
      }));
    const tokens = await this.openSession(user, randomUUID());
    return { ...tokens, user, redirectPath: consumed.redirectPath };
  }

  /**
   * Rotates the refresh token. Reusing an already rotated token revokes the whole
   * family (theft detection), except within a short grace period that absorbs
   * lost responses and concurrent tabs.
   */
  async refresh(refreshToken: string): Promise<SessionTokens> {
    const now = new Date();
    const tokenHash = hashToken(refreshToken);
    const session = await this.sessions.findByHash(tokenHash);
    if (!session || session.revokedAt || session.expiresAt <= now) {
      throw new UnauthenticatedError(SESSION_EXPIRED);
    }
    if (session.rotatedAt || !(await this.sessions.markRotated(session.id, now))) {
      const rotatedAt = session.rotatedAt ?? (await this.sessions.findByHash(tokenHash))?.rotatedAt;
      const withinGrace =
        rotatedAt != null && now.getTime() - rotatedAt.getTime() < REFRESH_REUSE_GRACE_MS;
      if (!withinGrace) {
        await this.sessions.revokeFamily(session.familyId, now);
        this.logger.warn(`Refresh token reuse: session family ${session.familyId} revoked`);
        throw new UnauthenticatedError(SESSION_EXPIRED);
      }
    }
    const user = await this.users.findById(session.userId);
    if (!user) throw new UnauthenticatedError(SESSION_EXPIRED);
    return this.openSession(user, session.familyId);
  }

  async logout(refreshToken: string): Promise<void> {
    const session = await this.sessions.findByHash(hashToken(refreshToken));
    if (session) await this.sessions.revokeFamily(session.familyId, new Date());
  }

  private async openSession(user: User, familyId: string): Promise<SessionTokens> {
    const refreshToken = generateOpaqueToken();
    await this.sessions.create({
      userId: user.id,
      familyId,
      tokenHash: hashToken(refreshToken),
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    });
    return {
      accessToken: await this.accessTokens.issue(user),
      refreshToken,
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    };
  }
}
