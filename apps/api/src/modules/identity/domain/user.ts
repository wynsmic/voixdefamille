/** Authenticated caller, as asserted by a verified access token. */
export interface Principal {
  sub: string;
  email?: string;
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
  findBySub(sub: string): Promise<User | null>;
  createWithIdentity(sub: string, email: string | null, profile: IdentityProfile): Promise<User>;
}

export const USER_REPOSITORY = Symbol('UserRepository');
