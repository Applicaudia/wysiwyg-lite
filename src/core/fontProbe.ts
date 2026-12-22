/**
 * Dev font-probe protocol constants and warning copy, shared by both platform
 * mirrors (docs/STYLE.md section 2). The mirrors keep only the measurement
 * mechanics (canvas measureText vs rendered-fixture onLayout); probe glyphs,
 * tolerances and warning templates are never re-typed per platform.
 */

/** Probe glyph count for cell-width measurement ('M' x N / N = one cell). */
export const PROBE_CELL_GLYPHS = 'M'.repeat(100);
/** Distinguish real monospace from proportional fallback: same length, different width. */
export const MONO_PROBE_WIDE = 'W'.repeat(10);
export const MONO_PROBE_NARROW = 'i'.repeat(10);

/** Cell-width comparison tolerance for canvas measureText (sub-pixel rounding), px. */
export const CANVAS_WIDTH_TOLERANCE_PX = 0.01;
/** Cell-width comparison tolerance for native onLayout (device pixel rounding), px. */
export const LAYOUT_WIDTH_TOLERANCE_PX = 0.5;

/** Font size used only for the dev probe measurement, in px. */
export const PROBE_FONT_SIZE_PX = 16;

/** Which probe invariant failed. */
export type FontProbeWarningKind = 'proportional' | 'boldDrift';

/**
 * Dev-probe warning copy; `surface` names the runtime ('platform' web,
 * 'device' native).
 */
export function fontProbeWarning(
  kind: FontProbeWarningKind,
  fontFamily: string,
  surface: string,
): string {
  if (kind === 'proportional') {
    return `[wysiwyg-lite] "${fontFamily}" is not a fixed-width font on this ${surface} (proportional fallback); overlay alignment will drift.`;
  }
  return `[wysiwyg-lite] bold cell width differs from regular cell width for "${fontFamily}"; styled runs will drift.`;
}
