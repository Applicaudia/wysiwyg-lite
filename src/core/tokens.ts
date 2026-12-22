/**
 * Shared protocol constants: marker syntax, escape character, editor-mechanics
 * defaults. Marker syntax appears in parsing, emission and (as the presence
 * oracle) toggle logic, so it lives at the shared scope, never re-typed.
 * See docs/markdown-dialect.md for the full dialect contract.
 */

/** Bold inline marker. Always exactly two emphasis chars. */
export const BOLD_MARKER = '**';
/** Italic inline marker. Exactly one emphasis char. */
export const ITALIC_MARKER = '*';
/** Backslash prefix that makes the next character literal. */
export const ESCAPE_CHAR = '\\';
/** The character both markers are built from; also a literal that gets escaped on emit. */
export const EMPHASIS_CHAR = '*';

/**
 * Neutral fallback accent (caret/selection) for an unthemed embed. The only
 * hardcoded color in src/ (docs/STYLE.md section 1): the fallback theme module
 * is the sanctioned place, so a themed embed is never forced to pick one.
 */
export const DEFAULT_ACCENT_COLOR = '#374151';

/**
 * Default editor font family: the GENERIC monospace stack. Consumers may swap
 * WHICH fixed-width font via the fontFamily prop, never WHETHER it is
 * fixed-width (docs/STYLE.md section 2). Named families like "Menlo" are
 * proportional fallbacks on some Android versions; the generic family is
 * weight-equal everywhere (spike-measured on web, Android, iOS).
 */
export const DEFAULT_FONT_FAMILY = 'monospace';
