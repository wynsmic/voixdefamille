/** Ports and rules of the magic-link sign-in (docs/adr/0005-magic-link-identity.md). */

export const LOGIN_LINK_TTL_MS = 15 * 60 * 1000;
export const REFRESH_TTL_MS = 60 * 24 * 3600 * 1000;
/** A just-rotated refresh token still works this long (lost response, concurrent tabs). */
export const REFRESH_REUSE_GRACE_MS = 30 * 1000;
export const LINK_LIMIT_PER_EMAIL = { max: 5, windowMs: 15 * 60 * 1000 };
export const LINK_LIMIT_PER_IP = { max: 20, windowMs: 60 * 60 * 1000 };

export interface NewLoginToken {
  email: string;
  tokenHash: string;
  firstname?: string;
  lastname?: string;
  redirectPath?: string;
  requestIp?: string;
  expiresAt: Date;
}

export interface ConsumedLoginToken {
  email: string;
  firstname: string | null;
  lastname: string | null;
  redirectPath: string | null;
}

export interface LoginTokenRepository {
  create(token: NewLoginToken): Promise<void>;
  countSince(filter: { email?: string; requestIp?: string }, since: Date): Promise<number>;
  /** Atomically marks an unused, unexpired token as used; null when not consumable. */
  consume(tokenHash: string, now: Date): Promise<ConsumedLoginToken | null>;
}

export interface RefreshSessionRecord {
  id: string;
  userId: string;
  familyId: string;
  expiresAt: Date;
  rotatedAt: Date | null;
  revokedAt: Date | null;
}

export interface RefreshSessionRepository {
  create(session: {
    userId: string;
    familyId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<void>;
  findByHash(tokenHash: string): Promise<RefreshSessionRecord | null>;
  /** Atomically marks a live session as rotated; false if it was already rotated or revoked. */
  markRotated(id: string, now: Date): Promise<boolean>;
  revokeFamily(familyId: string, now: Date): Promise<void>;
}

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

export const LOGIN_TOKEN_REPOSITORY = Symbol('LoginTokenRepository');
export const REFRESH_SESSION_REPOSITORY = Symbol('RefreshSessionRepository');
export const MAILER = Symbol('Mailer');

/** Lower-cased, trimmed. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Only same-app relative paths: blocks open redirects such as "//evil.test" or "https://…". */
export function safeRedirectPath(path: string | undefined | null): string | undefined {
  if (!path) return undefined;
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\')) return undefined;
  return path.length <= 500 ? path : undefined;
}
