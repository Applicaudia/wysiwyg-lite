/**
 * Range math: clamping, normalization/merge, the diff-and-adjust
 * reconciliation rule (common-prefix/suffix), styled segmentation and
 * decoration composition.
 */

import {
  adjustRangesForReplacement,
  clampRange,
  computeRenderSegments,
  computeStyledSegments,
  isRangeInBounds,
  normalizeRanges,
  rangeCovers,
  removeSpanFromRanges,
} from './ranges';

describe('clampRange', () => {
  it('clamps edges into bounds without reordering', () => {
    expect(clampRange({ start: -5, end: 3 }, 4)).toEqual({ start: 0, end: 3 });
    expect(clampRange({ start: 1, end: 99 }, 4)).toEqual({ start: 1, end: 4 });
    expect(clampRange({ start: 3, end: 1 }, 4)).toEqual({ start: 3, end: 3 });
  });
});

describe('isRangeInBounds', () => {
  it('accepts well-formed ranges and rejects the rest', () => {
    expect(isRangeInBounds({ start: 0, end: 2 }, 4)).toBe(true);
    expect(isRangeInBounds({ start: 2, end: 2 }, 4)).toBe(true);
    expect(isRangeInBounds({ start: -1, end: 2 }, 4)).toBe(false);
    expect(isRangeInBounds({ start: 2, end: 1 }, 4)).toBe(false);
    expect(isRangeInBounds({ start: 0, end: 5 }, 4)).toBe(false);
  });
});

describe('normalizeRanges', () => {
  it('drops empty ranges, sorts, and merges overlaps', () => {
    expect(
      normalizeRanges(
        [
          { start: 4, end: 4 },
          { start: 2, end: 6 },
          { start: 0, end: 3 },
        ],
        10,
      ),
    ).toEqual([{ start: 0, end: 6 }]);
  });

  it('keeps adjacent-but-disjoint ranges separate (emission shape is preserved)', () => {
    expect(
      normalizeRanges(
        [
          { start: 0, end: 1 },
          { start: 1, end: 2 },
        ],
        2,
      ),
    ).toEqual([
      { start: 0, end: 1 },
      { start: 1, end: 2 },
    ]);
  });

  it('clamps to the given text length', () => {
    expect(normalizeRanges([{ start: 0, end: 99 }], 3)).toEqual([{ start: 0, end: 3 }]);
  });
});

describe('rangeCovers', () => {
  it('requires full coverage of the span', () => {
    expect(rangeCovers({ start: 0, end: 5 }, 1, 4)).toBe(true);
    expect(rangeCovers({ start: 0, end: 5 }, 0, 5)).toBe(true);
    expect(rangeCovers({ start: 0, end: 5 }, 1, 6)).toBe(false);
    expect(rangeCovers({ start: 2, end: 5 }, 0, 2)).toBe(false);
  });
});

describe('removeSpanFromRanges', () => {
  it('removes fully covered ranges', () => {
    expect(removeSpanFromRanges([{ start: 0, end: 5 }], 0, 5)).toEqual([]);
  });

  it('splits a partially overlapping range around the removed span', () => {
    expect(removeSpanFromRanges([{ start: 0, end: 10 }], 3, 5)).toEqual([
      { start: 0, end: 3 },
      { start: 5, end: 10 },
    ]);
  });

  it('keeps untouched ranges and trims edge overlaps', () => {
    expect(
      removeSpanFromRanges(
        [
          { start: 0, end: 2 },
          { start: 4, end: 8 },
        ],
        1,
        5,
      ),
    ).toEqual([
      { start: 0, end: 1 },
      { start: 5, end: 8 },
    ]);
  });
});

describe('adjustRangesForReplacement', () => {
  it('shifts ranges after an insertion before them', () => {
    expect(adjustRangesForReplacement('ab cd', 'XYab cd', [{ start: 3, end: 5 }])).toEqual([
      { start: 5, end: 7 },
    ]);
  });

  it('leaves ranges before an insertion untouched', () => {
    expect(adjustRangesForReplacement('ab cd', 'abXY cd', [{ start: 0, end: 2 }])).toEqual([
      { start: 0, end: 2 },
    ]);
  });

  it('collapses ranges inside a deleted span (delete across boundary, spike case)', () => {
    // 'a XYb cZ' bold [2,5) minus [1,4) -> 'ab cZ' bold [1,2)
    expect(adjustRangesForReplacement('a XYb cZ', 'ab cZ', [{ start: 2, end: 5 }])).toEqual([
      { start: 1, end: 2 },
    ]);
  });

  it('grows a range containing the inserted splice', () => {
    expect(
      adjustRangesForReplacement('hello world', 'hello XY world', [{ start: 0, end: 11 }]),
    ).toEqual([{ start: 0, end: 14 }]);
  });

  it('keeps a range edge at an end-of-buffer splice put (typing after styled text does not extend it)', () => {
    expect(adjustRangesForReplacement('hello', 'hello world', [{ start: 0, end: 5 }])).toEqual([
      { start: 0, end: 5 },
    ]);
  });

  it('maps an edge inside the replaced span to the splice point', () => {
    expect(adjustRangesForReplacement('abcdefgh', 'aXYfgh', [{ start: 2, end: 6 }])).toEqual([
      { start: 1, end: 4 },
    ]);
  });

  it('drops ranges that become empty after the edit', () => {
    expect(
      adjustRangesForReplacement('abc', 'a', [
        { start: 1, end: 3 },
        { start: 0, end: 1 },
      ]),
    ).toEqual([{ start: 0, end: 1 }]);
  });
});

describe('computeStyledSegments', () => {
  it('splits at range boundaries into bold/italic/combined/plain runs', () => {
    const segments = computeStyledSegments('abcd', [{ start: 0, end: 4 }], [{ start: 2, end: 4 }]);
    expect(segments).toEqual([
      { start: 0, end: 2, bold: true, italic: false },
      { start: 2, end: 4, bold: true, italic: true },
    ]);
  });

  it('handles an empty buffer and clamps out-of-range boundaries', () => {
    expect(computeStyledSegments('', [{ start: 0, end: 3 }], [])).toEqual([]);
    const segments = computeStyledSegments('ab', [{ start: -3, end: 99 }], []);
    expect(segments).toEqual([{ start: 0, end: 2, bold: true, italic: false }]);
  });
});

describe('computeRenderSegments', () => {
  it('composes overlapping decorations into the styled segments', () => {
    const segments = computeRenderSegments(
      'abcd',
      [{ start: 0, end: 2 }],
      [],
      [{ start: 1, end: 3, color: '#ff0000' }],
    );
    expect(segments).toEqual([
      {
        start: 0,
        end: 2,
        bold: true,
        italic: false,
        decorations: [{ start: 1, end: 3, color: '#ff0000' }],
      },
      {
        start: 2,
        end: 4,
        bold: false,
        italic: false,
        decorations: [{ start: 1, end: 3, color: '#ff0000' }],
      },
    ]);
  });

  it('leaves segments without decorations empty', () => {
    const segments = computeRenderSegments('ab', [], [], []);
    expect(segments).toEqual([{ start: 0, end: 2, bold: false, italic: false, decorations: [] }]);
  });
});
