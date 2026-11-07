// In-memory adapters for unit tests (excluded from the build).
import type {
  ConsumedLoginToken,
  LoginTokenRepository,
  MailMessage,
  Mailer,
  NewLoginToken,
  RefreshSessionRecord,
  RefreshSessionRepository,
} from '../domain/sign-in';
import type { IdentityProfile, User, UserRepository } from '../domain/user';

export class InMemoryUsers implements UserRepository {
  readonly users: User[] = [];
  readonly testSubjects = new Map<string, string>(); // sub → user id

  async findById(id: string) {
    return this.users.find((u) => u.id === id) ?? null;
  }
  async findByEmail(email: string) {
    return this.users.find((u) => u.email?.toLowerCase() === email.toLowerCase()) ?? null;
  }
  async createFromEmail(email: string, p: IdentityProfile) {
    return this.add(email, p);
  }
  async findByTestSubject(sub: string) {
    const id = this.testSubjects.get(sub);
    return id ? this.findById(id) : null;
  }
  async createWithTestSubject(sub: string, email: string | null, p: IdentityProfile) {
    const user = this.add(email, p);
    this.testSubjects.set(sub, user.id);
    return user;
  }
  private add(email: string | null, p: IdentityProfile): User {
    const user: User = {
      id: `u${this.users.length + 1}`,
      email,
      firstname: p.firstname,
      lastname: p.lastname,
      phone: p.phone ?? null,
    };
    this.users.push(user);
    return user;
  }
}

export class InMemoryLoginTokens implements LoginTokenRepository {
  readonly tokens: (NewLoginToken & { usedAt: Date | null; createdAt: Date })[] = [];

  async create(token: NewLoginToken) {
    this.tokens.push({ ...token, usedAt: null, createdAt: new Date() });
  }
  async countSince(filter: { email?: string; requestIp?: string }, since: Date) {
    return this.tokens.filter(
      (t) =>
        t.createdAt >= since &&
        (!filter.email || t.email === filter.email) &&
        (!filter.requestIp || t.requestIp === filter.requestIp),
    ).length;
  }
  async consume(tokenHash: string, now: Date): Promise<ConsumedLoginToken | null> {
    const t = this.tokens.find((x) => x.tokenHash === tokenHash);
    if (!t || t.usedAt || t.expiresAt <= now) return null;
    t.usedAt = now;
    return {
      email: t.email,
      firstname: t.firstname ?? null,
      lastname: t.lastname ?? null,
      redirectPath: t.redirectPath ?? null,
    };
  }
}

export class InMemoryRefreshSessions implements RefreshSessionRepository {
  readonly sessions: (RefreshSessionRecord & { tokenHash: string })[] = [];

  async create(s: { userId: string; familyId: string; tokenHash: string; expiresAt: Date }) {
    this.sessions.push({
      ...s,
      id: `s${this.sessions.length + 1}`,
      rotatedAt: null,
      revokedAt: null,
    });
  }
  async findByHash(tokenHash: string) {
    return this.sessions.find((s) => s.tokenHash === tokenHash) ?? null;
  }
  async markRotated(id: string, now: Date) {
    const s = this.sessions.find((x) => x.id === id);
    if (!s || s.rotatedAt || s.revokedAt) return false;
    s.rotatedAt = now;
    return true;
  }
  async revokeFamily(familyId: string, now: Date) {
    this.sessions
      .filter((s) => s.familyId === familyId && !s.revokedAt)
      .forEach((s) => (s.revokedAt = now));
  }
}

export class OutboxMailer implements Mailer {
  readonly sent: MailMessage[] = [];
  async send(message: MailMessage) {
    this.sent.push(message);
  }
  /** Token from the last sign-in link sent. */
  lastToken(): string {
    const match = /#token=([\w-]+)/.exec(this.sent.at(-1)?.text ?? '');
    if (!match) throw new Error('No sign-in link sent');
    return match[1];
  }
}
