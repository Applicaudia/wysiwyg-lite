/**
 * Editor style tokens (docs/STYLE.md): every visual decision a consumer can
 * make is a named token with a neutral fallback. The component never
 * hardcodes colors, fonts or spacing outside this module's fallbacks.
 */

export interface EditorStyleTokens {
  /** Fixed-width font family. Which monospace, never whether (see STYLE.md section 2). */
  fontFamily?: string | undefined;
  /** Base font size in px (uniform across the surface; no per-segment sizes). */
  fontSize?: number | undefined;
  /** Line height in px; must match between the input and the overlay. */
  lineHeight?: number | undefined;
  /** Ink color for text and styled runs; undefined = inherit. */
  textColor?: string | undefined;
  /** Caret and selection accent; falls back to DEFAULT_ACCENT_COLOR. */
  accentColor?: string | undefined;
  /** Editor surface background; undefined = transparent (host shows through). */
  surfaceBackgroundColor?: string | undefined;
  /** Placeholder ink; undefined = platform default (native placeholder only). */
  placeholderColor?: string | undefined;
}

export { DEFAULT_ACCENT_COLOR, DEFAULT_FONT_FAMILY } from './core/tokens';
