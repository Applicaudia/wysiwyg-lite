/**
 * Golden round-trip fixtures: markdown -> plain+ranges -> markdown lossless
 * (exact cases byte-identical) and canonical-stable (malformed/legacy input
 * re-canonicalizes once, then the second pass is byte-identical). Plus
 * index-map bijection on every fixture, heading conversion, escapes, and
 * boundary validation.
 */

import fixturesJson from '../__fixtures__/markdown-round-trip.json';
import {
  markdownIndexToPlainIndex,
  markdownToPlainRanges,
  plainIndexToMarkdownIndex,
  plainRangesToMarkdown,
} from './markdown';
import { BOLD_MARKER, EMPHASIS_CHAR, ESCAPE_CHAR, ITALIC_MARKER } from './tokens';
import { PreconditionError } from './contracts';

interface FixtureCase {
  name: string;
  markdown: string;
  expectation: 'exact' | 'canonical';
}

const FIXTURES = fixturesJson as FixtureCase[];

describe.each(FIXTURES)('round-trip: $name', ({ markdown, expectation }) => {
  it(expectation === 'exact' ? 'emits byte-identical markdown' : 're-canonicalizes stably', () => {
    const first = markdownToPlainRanges(markdown);
    const emittedOnce = plainRangesToMarkdown(first.plain, first.bold, first.italic);
    if (expectation === 'exact') {
      expect(emittedOnce).toBe(markdown);
    }
    const second = markdownToPlainRanges(emittedOnce);
    const emittedTwice = plainRangesToMarkdown(second.plain, second.bold, second.italic);
    expect(emittedTwice).toBe(emittedOnce);
  });

  it('keeps the index map a bijection over sourced plain characters', () => {
    const parsed = markdownToPlainRanges(markdown);
    const markdownLength = parsed.markdownLength;
    expect(parsed.plainToMarkdown).toHaveLength(parsed.plain.length + 1);
    for (let plainIndex = 0; plainIndex < parsed.plain.length; plainIndex++) {
      const markdownIndex = plainIndexToMarkdownIndex(parsed, plainIndex);
      // Synthesized characters (unclosed-marker literals) have no source position.
      if (markdownIndex >= markdownLength) {
        continue;
      }
      expect(markdownIndexToPlainIndex(parsed, markdownIndex)).toBe(plainIndex);
    }
    expect(markdownIndexToPlainIndex(parsed, markdownLength)).toBe(parsed.plain.length);
    expect(markdownIndexToPlainIndex(parsed, 0)).toBe(0);
  });

  it('keeps plain characters inside the markdown length or synthesized at its end', () => {
    const parsed = markdownToPlainRanges(markdown);
    for (const sourceOffset of parsed.plainToMarkdown) {
      expect(sourceOffset).toBeGreaterThanOrEqual(0);
      expect(sourceOffset).toBeLessThanOrEqual(markdown.length);
    }
  });
});

describe('markdownToPlainRanges', () => {
  it('converts a heading line to a hashless full-line bold range', () => {
    const parsed = markdownToPlainRanges('## Notes');
    expect(parsed.plain).toBe('Notes');
    expect(parsed.bold).toEqual([{ start: 0, end: 5 }]);
    expect(parsed.italic).toEqual([]);
  });

  it('keeps a hashless marker-free line literal when hashes lack trailing whitespace', () => {
    const parsed = markdownToPlainRanges('####tag');
    expect(parsed.plain).toBe('####tag');
    expect(parsed.bold).toEqual([]);
  });

  it('merges a heading range with identical inline bold content instead of double-wrapping', () => {
    const parsed = markdownToPlainRanges('## **Notes**');
    expect(parsed.plain).toBe('Notes');
    expect(parsed.bold).toEqual([{ start: 0, end: 5 }]);
    const emitted = plainRangesToMarkdown(parsed.plain, parsed.bold, parsed.italic);
    expect(emitted).toBe(`${BOLD_MARKER}Notes${BOLD_MARKER}`);
  });

  it('tracks markdown source offsets through escapes and markers', () => {
    const parsed = markdownToPlainRanges('a \\*b**c**');
    // plain: 'a *bc' sourced from markdown offsets 0, 1, 3, 4, 7
    expect(parsed.plain).toBe('a *bc');
    expect(parsed.plainToMarkdown.slice(0, 5)).toEqual([0, 1, 3, 4, 7]);
    expect(parsed.plainToMarkdown).toHaveLength(parsed.plain.length + 1);
  });

  it('maps synthesized unclosed-marker stars to the markdown length', () => {
    const parsed = markdownToPlainRanges(`a ${BOLD_MARKER}b`);
    expect(parsed.plain).toBe(`a b${EMPHASIS_CHAR}${EMPHASIS_CHAR}`);
    const markdownLength = 'a **b'.length;
    expect(parsed.plainToMarkdown[3]).toBe(markdownLength);
    expect(parsed.plainToMarkdown[4]).toBe(markdownLength);
    expect(parsed.plainToMarkdown[5]).toBe(markdownLength);
  });

  it('treats *** as bold-open then italic-open', () => {
    const parsed = markdownToPlainRanges(
      `${BOLD_MARKER}${ITALIC_MARKER}x${ITALIC_MARKER}${BOLD_MARKER}`,
    );
    expect(parsed.plain).toBe('x');
    expect(parsed.bold).toEqual([{ start: 0, end: 1 }]);
    expect(parsed.italic).toEqual([{ start: 0, end: 1 }]);
  });

  it('escapes literal emphasis chars and backslashes on emit', () => {
    const emitted = plainRangesToMarkdown(`a ${EMPHASIS_CHAR}b ${ESCAPE_CHAR}c`, [], []);
    expect(emitted).toBe(`a \\${EMPHASIS_CHAR}b ${ESCAPE_CHAR}${ESCAPE_CHAR}c`);
  });

  it('rejects non-string markdown input at the boundary', () => {
    expect(() => markdownToPlainRanges(undefined as unknown as string)).toThrow(PreconditionError);
    expect(() => markdownToPlainRanges(42 as unknown as string)).toThrow(PreconditionError);
  });

  it('rejects non-array ranges on emit', () => {
    expect(() => plainRangesToMarkdown('text', null as unknown as [], [])).toThrow(
      PreconditionError,
    );
  });

  it('rejects malformed ranges on emit (negative start, inverted edges)', () => {
    expect(() => plainRangesToMarkdown('text', [{ start: -1, end: 2 }], [])).toThrow(
      PreconditionError,
    );
    expect(() => plainRangesToMarkdown('text', [{ start: 3, end: 1 }], [])).toThrow(
      PreconditionError,
    );
    expect(() => plainRangesToMarkdown('text', [], [{ start: 0, end: -2 }])).toThrow(
      PreconditionError,
    );
  });
});

describe('index map queries', () => {
  const sample = markdownToPlainRanges('ab **cd** e');

  it('maps the end position to the markdown length', () => {
    expect(plainIndexToMarkdownIndex(sample, sample.plain.length)).toBe('ab **cd** e'.length);
  });

  it('rejects out-of-bounds plain indices', () => {
    expect(() => plainIndexToMarkdownIndex(sample, -1)).toThrow(PreconditionError);
    expect(() => plainIndexToMarkdownIndex(sample, sample.plain.length + 1)).toThrow(
      PreconditionError,
    );
  });

  it('rejects out-of-bounds markdown indices', () => {
    expect(() => markdownIndexToPlainIndex(sample, -1)).toThrow(PreconditionError);
    expect(() => markdownIndexToPlainIndex(sample, 'ab **cd** e'.length + 1)).toThrow(
      PreconditionError,
    );
  });

  it('maps marker-interior offsets to the plain position where the marker sat', () => {
    // offsets 3 and 4 are the '**' before 'cd'; both sit at plain index 3.
    expect(markdownIndexToPlainIndex(sample, 3)).toBe(3);
    expect(markdownIndexToPlainIndex(sample, 4)).toBe(3);
    expect(markdownIndexToPlainIndex(sample, 5)).toBe(3);
    expect(markdownIndexToPlainIndex(sample, 6)).toBe(4);
  });
});
