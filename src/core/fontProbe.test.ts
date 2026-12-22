/**
 * Dev font-probe protocol constants: probe glyph runs and warning templates.
 */

import {
  CANVAS_WIDTH_TOLERANCE_PX,
  LAYOUT_WIDTH_TOLERANCE_PX,
  MONO_PROBE_NARROW,
  MONO_PROBE_WIDE,
  PROBE_CELL_GLYPHS,
  PROBE_FONT_SIZE_PX,
  fontProbeWarning,
} from './fontProbe';

describe('dev font probe constants', () => {
  it('builds the probe glyph runs', () => {
    expect(PROBE_CELL_GLYPHS).toBe('M'.repeat(100));
    expect(MONO_PROBE_WIDE).toBe('W'.repeat(10));
    expect(MONO_PROBE_NARROW).toBe('i'.repeat(10));
    expect(PROBE_FONT_SIZE_PX).toBe(16);
  });

  it('keeps per-mechanics tolerances distinct', () => {
    expect(CANVAS_WIDTH_TOLERANCE_PX).toBeLessThan(LAYOUT_WIDTH_TOLERANCE_PX);
    expect(LAYOUT_WIDTH_TOLERANCE_PX).toBe(0.5);
  });

  it('renders both warning templates with the family and surface', () => {
    const proportional = fontProbeWarning('proportional', 'Menlo', 'device');
    expect(proportional).toContain('"Menlo"');
    expect(proportional).toContain('is not a fixed-width font on this device');
    const boldDrift = fontProbeWarning('boldDrift', 'monospace', 'platform');
    expect(boldDrift).toContain('bold cell width differs from regular cell width');
    expect(boldDrift).toContain('"monospace"');
  });
});
