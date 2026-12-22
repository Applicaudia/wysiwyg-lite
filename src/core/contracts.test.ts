/**
 * Contract primitives: typed errors thrown with the right class.
 */

import {
  PostconditionError,
  PreconditionError,
  InvariantError,
  requiresNonNullish,
  requires,
  checks,
  ensures,
} from './contracts';

describe('contract primitives', () => {
  it('requires throws PreconditionError', () => {
    expect(() => requires(false, 'bad input')).toThrow(PreconditionError);
    expect(() => requires(true, 'fine')).not.toThrow();
  });

  it('checks throws InvariantError', () => {
    expect(() => checks(false, 'broken invariant')).toThrow(InvariantError);
    expect(() => checks(true, 'fine')).not.toThrow();
  });

  it('ensures throws PostconditionError', () => {
    expect(() => ensures(false, 'broken postcondition')).toThrow(PostconditionError);
    expect(() => ensures(true, 'fine')).not.toThrow();
  });

  it('errors carry the message', () => {
    expect(() => requires(false, 'the message')).toThrow('the message');
  });

  it('requiresNonNullish returns the value when present', () => {
    expect(requiresNonNullish('value', 'must exist')).toBe('value');
    expect(() => requiresNonNullish(null, 'was null')).toThrow(PreconditionError);
    expect(() => requiresNonNullish(undefined, 'was undefined')).toThrow(PreconditionError);
  });
});
