/**
 * Lightweight design-by-contract primitives. Boundary validation (parsing,
 * offset checks, untrusted input) NEVER compiles away; the other contracts are
 * developer assertions and may be stripped in release builds by a future
 * build step.
 */

export class PreconditionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PreconditionError';
  }
}

export class InvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvariantError';
  }
}

export class PostconditionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PostconditionError';
  }
}

/** Precondition on the caller side; throws PreconditionError. */
export function requires(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new PreconditionError(message);
  }
}

/** Internal invariant; throws InvariantError. */
export function checks(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new InvariantError(message);
  }
}

/** Postcondition on the implementor side; throws PostconditionError. */
export function ensures(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new PostconditionError(message);
  }
}

/** Asserts non-nullish and returns the narrowed value. */
export function requiresNonNullish<T>(
  value: T | null | undefined,
  message: string,
): NonNullable<T> {
  requires(value !== null && value !== undefined, message);
  return value;
}
