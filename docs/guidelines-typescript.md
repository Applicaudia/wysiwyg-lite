# TypeScript & Code Quality Guidelines

Coding standards for this library. A library has a stricter bar than an app: everything here ships into strangers' bundles.

## 1. The "No Magic Strings/Numbers" Rule

- **CRITICAL: NO magic strings or numbers. Period.** Every literal in logic or
  config: timeouts, limits, thresholds, marker syntax, enum-like strings,
  protocol values, is a named `UPPER_CASE` constant with its rationale in a
  doc comment, at the narrowest shared scope: local when truly single-file,
  exported the moment a second file uses or constrains it. Derived values
  multiply the constant (`DEBOUNCE_MS * 2`), never restate the magnitude.

- **CRITICAL: SSOT identifiers, not just types.** Any literal that crosses a
  bundle boundary or appears in more than one file: marker characters, event
  names, error codes, storage keys, is a named export in one shared module,
  imported everywhere. Hardcoding a marker at a second site lets writer/reader
  drift ship green through tsc, lint, and tests. `**` in core is one constant,
  not a spelling repeated in five files.

Strings for display (messages, labels) are fine inline; strings for state or
protocol are not.

### 1a. String Literals in Tests

Tests must reference shared constants instead of re-typed literals:

```typescript
// BAD: re-typed syntax; drifts while green
expect(serialize(doc)).toContain('**');

// GOOD: assertion stays in sync via the compiler
import { BOLD_MARKER } from '../core/markers';
expect(serialize(doc)).toContain(`${BOLD_MARKER}text${BOLD_MARKER}`);
```

Import the constant the production code uses for marker syntax, event names,
error codes; the test then fails to compile if it drifts. A literal is allowed
only when no shared export exists; if the same literal is needed twice,
extract it.

## 2. Centralized Definitions

- Universal types, marker kinds, and constants: `src/core/` (e.g.
  `core/markers.ts`, `core/markerKinds.ts`).
- Component-level prop types: next to the component, exported.
- Style token types (see STYLE.md): `src/tokens.ts`.

Prefer `const` objects with `as const` plus a derived union type
(`typeof MarkerKind[keyof typeof MarkerKind]`) over a hand-written union; the
two can never disagree.

## 3. Defensive Programming at the Component Boundary

Public API inputs are untrusted: consumers pass any string, any options
object. Parse and validate at the boundary; trust types only inside the core.

- **Validate markdown input once, at entry.** Offsets from platform mirrors
  are checked against `0 <= offset <= value.length` before use; a bad offset
  throws a `PreconditionError`, never silent clamping that corrupts markers.
- **Always-on boundary validators never compile away.** Input parsing and
  offset range checks are correctness checks, not removable assertions.
  Internal contracts (below) may be.
- **Make invalid states unrepresentable.** Model marker segments as a
  discriminated union on `MarkerKind`; an action that requires a selection
  range carries the range in its type, not as an optional field checked by UI
  code.
- **No unsafe domain casts.** Never `as any` a domain value. Parse `unknown`,
  validate with a guard, return a typed value or explicit error.

## 4. Design by Contract

A lightweight contracts module (`src/core/contracts.ts`) provides:
`requires` (preconditions, `PreconditionError`), `checks` (invariants,
`InvariantError`), `ensures` (postconditions, `PostconditionError`), and
`requiresNonNullish` (asserts non-nullish, returns `NonNullable<T>`).

Golden rules:

1. Boundary validation (section 3) always runs. Internal `requires`/`checks`/
   `ensures` enforce developer contracts and may compile away in release
   builds.
2. Contract expressions are pure: no side effects inside a condition
   (`requires(items.pop() !== undefined)` is wrong; check `items.length`).
3. Capture pre-state before mutation for postconditions.

## 5. Named Math: Derived Values Into Variables

**Never do arithmetic inside an `if` condition or repeat it in the body.**
Compute the derived value into a named variable first; the name states what
the number means, not how it was computed. Branch on a named boolean for
multi-clause conditions.

```typescript
// BAD: arithmetic buried in the condition, repeated in the body
if (now - lastEditAt < CHANGE_DEBOUNCE_MS) { ... }

// GOOD: computed once, named, reused
const timeSinceEditMs = now - lastEditAt;
const isInsideDebounce = timeSinceEditMs >= 0 && timeSinceEditMs < CHANGE_DEBOUNCE_MS;
if (isInsideDebounce) { ... }
```

Single computation means conditions and derived values can never disagree;
edge semantics (negative elapsed from clock skew, empty-sum zero) are decided
once at the definition.

## 6. Thin Platform Mirrors (CRITICAL)

`src/native/*` and `src/web/*` hold ONLY genuine platform-SDK bindings or
diverging runtime primitives.

- **Banned:** copy-pasted files, identical wrapper methods, or mostly-shared
  logic shipped as a "mirror".
- **Required:** shared orchestration, toggle policies, offset arithmetic, or
  identical delegations (more than 10 lines) live in a shared `src/core/*`
  factory taking a minimal platform-bindings struct. Each mirror is a thin
  adapter binding platform primitives to the factory.
- **Layering:** mirrors never import from `src/components/` or each other.
- **KISS:** the simplest code that works wins. No single-implementation
  interfaces, no speculative abstractions. Decision ladder: needed at all?
  already in core? platform stdlib? existing devDependency? shortest working
  diff.

## 7. Type Safety

- No `any` except at platform glue boundaries, then immediately re-typed.
- Handle `null`/`undefined` explicitly; extract a guarded parameter to a
  `const` before the null check when narrowing does not carry across a helper
  call; never use `!` to silence a legitimate warning.
- Catch clauses are `unknown`; narrow with `instanceof Error` before reading
  `.message`.
- `switch` over enum-like values with a `default` that throws or logs, so a
  new marker kind cannot silently no-op.

## 8. Test Guidelines

- **Assert via imported constants and defaults**, never re-typed literals
  (section 1a). One definition means a test fails only when behavior changed.
- **Mocks are annotated with the shared type** they stand in for
  (`const bindings: TextInputBindings = ...`), so the compiler verifies the
  mock against the contract instead of inferring a lookalike that drifts
  silently.
- **Test observable outcomes:** the markdown string produced, the offset
  range selected. Not a fixture's existence, a mocked return value, or an
  internal call count unless the call IS the contract.
- **Round-trip property tests are first-class:** `fromMarkdown(toMarkdown(x))
=== x` on representative inputs, including edge cases (markers at offset 0,
  adjacent markers, markers spanning newlines).
- Defaults for record types live next to the type as `DEFAULT_<TYPENAME>`;
  production and tests both spread it. Never restate defaults field by field.
