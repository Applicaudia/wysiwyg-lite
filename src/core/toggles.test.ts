/**
 * Toggle semantics (M1 rules re-homed onto buffer + ranges): caret word
 * expansion, per-line application, escaped-star stops, whitespace guards,
 * unwrap of covered spans, reversibility.
 */

import { markdownToPlainRanges, plainRangesToMarkdown } from './markdown';
import { toggleStyle } from './toggles';
import { BOLD_MARKER } from './tokens';

const BOLD = BOLD_MARKER;

function bufferOf(
  plain: string,
  bold: { start: number; end: number }[] = [],
  italic: { start: number; end: number }[] = [],
) {
  return { plain, bold, italic };
}

describe('collapsed caret word expansion', () => {
  it('wraps the word under the caret', () => {
    const result = toggleStyle(bufferOf('say hello world'), { start: 7, end: 7 }, 'bold');
    expect(result.buffer.bold).toEqual([{ start: 4, end: 9 }]);
    expect(result.buffer.plain).toBe('say hello world');
    expect(result.selection).toEqual({ start: 4, end: 9 });
  });

  it('is a no-op when there is no word under the caret', () => {
    const empty = toggleStyle(bufferOf(''), { start: 0, end: 0 }, 'bold');
    expect(empty.buffer.bold).toEqual([]);
    expect(empty.buffer.plain).toBe('');
    const whitespace = toggleStyle(bufferOf('   '), { start: 1, end: 1 }, 'bold');
    expect(whitespace.buffer.bold).toEqual([]);
  });

  it('stops at a literal emphasis char adjacent to the caret (escaped-star rule)', () => {
    // Literal stars in the buffer (from canonicalized escaped stars).
    const result = toggleStyle(bufferOf('a *b* c'), { start: 3, end: 3 }, 'italic');
    expect(result.buffer.italic).toEqual([]);
    expect(result.buffer.plain).toBe('a *b* c');
  });

  it('is a no-op on a caret resting on a line-start list bullet', () => {
    const result = toggleStyle(bufferOf('- item'), { start: 1, end: 1 }, 'bold');
    expect(result.buffer.bold).toEqual([]);
  });

  it('expands a caret at the end of a word backwards', () => {
    const result = toggleStyle(bufferOf('word'), { start: 4, end: 4 }, 'bold');
    expect(result.buffer.bold).toEqual([{ start: 0, end: 4 }]);
  });

  it('expands a caret at buffer start forwards', () => {
    const result = toggleStyle(bufferOf('word'), { start: 0, end: 0 }, 'bold');
    expect(result.buffer.bold).toEqual([{ start: 0, end: 4 }]);
  });

  it('wraps the word BEHIND a caret resting on whitespace', () => {
    const result = toggleStyle(bufferOf('say hello'), { start: 3, end: 3 }, 'bold');
    expect(result.buffer.bold).toEqual([{ start: 0, end: 3 }]);
  });

  it('trims edge whitespace only where present (asymmetric selection)', () => {
    const result = toggleStyle(bufferOf('hello world'), { start: 6, end: 11 }, 'bold');
    expect(result.buffer.bold).toEqual([{ start: 6, end: 11 }]);
  });
});

describe('explicit selections', () => {
  it('wraps an uncovered selection and trims edge whitespace', () => {
    const result = toggleStyle(bufferOf('say hello world'), { start: 3, end: 11 }, 'bold');
    expect(result.buffer.bold).toEqual([{ start: 4, end: 11 }]);
    expect(result.selection).toEqual({ start: 4, end: 11 });
  });

  it('unwraps a selection fully covered by the range', () => {
    const result = toggleStyle(
      bufferOf('hello world', [{ start: 6, end: 11 }]),
      {
        start: 6,
        end: 11,
      },
      'bold',
    );
    expect(result.buffer.bold).toEqual([]);
    expect(result.selection).toEqual({ start: 6, end: 11 });
  });

  it('is reversible: unwrap then wrap restores the range', () => {
    const start = bufferOf('styled text', [{ start: 0, end: 11 }]);
    const unwrapped = toggleStyle(start, { start: 0, end: 11 }, 'bold');
    expect(unwrapped.buffer.bold).toEqual([]);
    const rewrapped = toggleStyle(unwrapped.buffer, unwrapped.selection, 'bold');
    expect(rewrapped.buffer.bold).toEqual([{ start: 0, end: 11 }]);
  });

  it('splits a covering range when the selection covers only part of it', () => {
    const result = toggleStyle(
      bufferOf('hello world', [{ start: 0, end: 11 }]),
      {
        start: 0,
        end: 5,
      },
      'bold',
    );
    expect(result.buffer.bold).toEqual([{ start: 5, end: 11 }]);
  });

  it('is a no-op for a whitespace-only selection', () => {
    const result = toggleStyle(bufferOf('a   b'), { start: 1, end: 4 }, 'bold');
    expect(result.buffer.bold).toEqual([]);
    expect(result.buffer.plain).toBe('a   b');
  });

  it('clamps out-of-bounds selections', () => {
    const result = toggleStyle(bufferOf('word'), { start: -10, end: 99 }, 'bold');
    expect(result.buffer.bold).toEqual([{ start: 0, end: 4 }]);
  });
});

describe('multiline selections apply per line', () => {
  it('wraps each line separately; ranges never span a newline', () => {
    const result = toggleStyle(bufferOf('one\ntwo'), { start: 0, end: 7 }, 'bold');
    expect(result.buffer.bold).toEqual([
      { start: 0, end: 3 },
      { start: 4, end: 7 },
    ]);
  });

  it('skips blank lines inside the selection and unwraps covered lines', () => {
    const covered = bufferOf('one\n\ntwo', [
      { start: 0, end: 3 },
      { start: 5, end: 8 },
    ]);
    const result = toggleStyle(covered, { start: 0, end: 8 }, 'bold');
    expect(result.buffer.bold).toEqual([]);
  });
});

describe('style independence', () => {
  it('bold and italic ranges coexist (nesting)', () => {
    const base = bufferOf('word', [{ start: 0, end: 4 }]);
    const result = toggleStyle(base, { start: 0, end: 4 }, 'italic');
    expect(result.buffer.bold).toEqual([{ start: 0, end: 4 }]);
    expect(result.buffer.italic).toEqual([{ start: 0, end: 4 }]);
  });

  it('toggleStyle dispatches by style name', () => {
    const result = toggleStyle(bufferOf('word'), { start: 0, end: 4 }, 'italic');
    expect(result.buffer.italic).toEqual([{ start: 0, end: 4 }]);
    expect(result.buffer.bold).toEqual([]);
  });

  it('wrapping a selection partially overlapping an existing range merges overlaps', () => {
    const result = toggleStyle(
      bufferOf('abcdefgh', [{ start: 0, end: 5 }]),
      { start: 3, end: 8 },
      'bold',
    );
    expect(result.buffer.bold).toEqual([{ start: 0, end: 8 }]);
  });

  it('toggling with nothing to do returns the same buffer object', () => {
    const base = bufferOf('a  b');
    const result = toggleStyle(base, { start: 1, end: 2 }, 'bold');
    expect(result.buffer).toBe(base);
  });
});

describe('emitted markdown round-trip', () => {
  it('emitted markdown from a per-line toggle round-trips through the converter', () => {
    const toggled = toggleStyle(bufferOf('one\ntwo'), { start: 0, end: 7 }, 'bold');
    const markdown = plainRangesToMarkdown(
      toggled.buffer.plain,
      toggled.buffer.bold,
      toggled.buffer.italic,
    );
    expect(markdown).toBe(`${BOLD}one${BOLD}\n${BOLD}two${BOLD}`);
    const reparsed = markdownToPlainRanges(markdown);
    expect(reparsed.plain).toBe('one\ntwo');
    expect(reparsed.bold).toEqual(toggled.buffer.bold);
  });
});
