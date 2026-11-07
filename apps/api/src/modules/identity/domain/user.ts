/** Authenticated caller, as asserted by a verified access token. */
export interface Principal {
  sub: string;
  email?: string;
  /**
   * "session": token issued by this API after a magic-link sign-in (sub = user id).
   * "test": non-production test issuer (sub linked through AuthProvider).
   */
  issuer: 'session' | 'test';
}

export interface User {
  id: string;
  firstname: string;
  lastname: string;
  email: string | null;
  phone: string | null;
}

export interface IdentityProfile {
  firstname: string;
  lastname: string;
  phone?: string | null;
}

export interface UserRepository {
  findById(id: string): Promise<User | null>;
  /** Case-insensitive. */
  findByEmail(email: string): Promise<User | null>;
  createFromEmail(email: string, profile: IdentityProfile): Promise<User>;
  findByTestSubject(sub: string): Promise<User | null>;
  createWithTestSubject(sub: string, email: string | null, profile: IdentityProfile): Promise<User>;
}

export const USER_REPOSITORY = Symbol('UserRepository');
