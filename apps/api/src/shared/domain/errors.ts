/**
 * Domain/application errors. They carry no HTTP knowledge; the HTTP adapter
 * (DomainErrorFilter) maps them to status codes.
 */
export abstract class DomainError extends Error {
  abstract readonly kind: 'not_found' | 'forbidden' | 'conflict' | 'invalid';
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

/** Also used when the caller lacks access, so resource existence is not leaked. */
export class NotFoundError extends DomainError {
  readonly kind = 'not_found' as const;
}

export class ForbiddenError extends DomainError {
  readonly kind = 'forbidden' as const;
}

export class ConflictError extends DomainError {
  readonly kind = 'conflict' as const;
}

/** Input that passes HTTP validation but breaks a domain rule. */
export class InvalidError extends DomainError {
  readonly kind = 'invalid' as const;
}
