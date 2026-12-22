/**
 * Formatting toggle semantics re-homed from LoopCloser M1 onto the plain
 * buffer + ranges (operating on plain currency; no marker characters are ever
 * inserted into the visible text).
 *
 * M1 semantics preserved: a non-empty selection fully covered by a range of
 * the style unwraps, anything else wraps; a collapsed caret expands to the
 * word under the caret (no-op when there is no word, when the caret is
 * adjacent to a literal emphasis char, or resting on a line-start list
 * bullet); never wraps whitespace-only selections; edge whitespace is trimmed
 * before wrapping; multiline selections apply PER LINE (a range never spans a
 * newline); toggles are reversible, NOT idempotent.
 */

import { normalizeRanges, rangeCovers, removeSpanFromRanges } from './ranges';
import { EMPHASIS_CHAR } from './tokens';
import type { EditorBuffer, FormatStyle, SelectionRange, StyleRange } from './types';

/** Line-start bullets the caret word expansion must never swallow. */
const LINE_START_LIST_MARKER_PATTERN = /^[-*]\s/;
const WHITESPACE_PATTERN = /\s/;

export interface ToggleResult {
  buffer: EditorBuffer;
  /** Selection in plain currency tracking the toggled content (no offset shifts: wrapping adds no characters). */
  selection: SelectionRange;
}

interface Span {
  start: number;
  end: number;
}

function rangesForStyle(buffer: EditorBuffer, style: FormatStyle): StyleRange[] {
  return style === 'bold' ? buffer.bold : buffer.italic;
}

function bufferWithStyle(
  buffer: EditorBuffer,
  style: FormatStyle,
  ranges: StyleRange[],
): EditorBuffer {
  return style === 'bold' ? { ...buffer, bold: ranges } : { ...buffer, italic: ranges };
}

/** Splits [start, end) into per-line spans; a toggle range never spans a newline. */
function splitLineSpans(text: string, start: number, end: number): Span[] {
  const spans: Span[] = [];
  let spanStart = start;
  for (let index = start; index < end; index++) {
    if (text[index] === '\n') {
      spans.push({ start: spanStart, end: index });
      spanStart = index + 1;
    }
  }
  spans.push({ start: spanStart, end });
  return spans;
}

/**
 * The non-whitespace word range under a collapsed caret, or null when there
 * is no word to act on: empty buffer, caret on whitespace, caret adjacent to
 * a literal emphasis char (the "word" would be a marker run rather than
 * prose), or a caret resting on a line-start list bullet.
 */
function wordSpanAtCaret(text: string, caret: number): Span | null {
  const isWordChar = (index: number): boolean =>
    index >= 0 && index < text.length && !WHITESPACE_PATTERN.test(text[index] ?? '');
  if (!isWordChar(caret) && !isWordChar(caret - 1)) {
    return null;
  }
  const charAtCaret = caret < text.length ? text[caret] : undefined;
  const charBeforeCaret = caret > 0 ? text[caret - 1] : undefined;
  const caretAdjacentToEmphasis =
    charAtCaret === EMPHASIS_CHAR || charBeforeCaret === EMPHASIS_CHAR;
  if (caretAdjacentToEmphasis) {
    return null;
  }
  let start = caret;
  while (start > 0 && !WHITESPACE_PATTERN.test(text[start - 1] ?? '')) {
    start--;
  }
  let end = caret;
  while (end < text.length && !WHITESPACE_PATTERN.test(text[end] ?? '')) {
    end++;
  }
  if (start === end) {
    return null;
  }
  const lineStart = text.lastIndexOf('\n', start - 1) + 1;
  const lineHead = text.slice(lineStart, lineStart + 2);
  const caretOnListBullet = start === lineStart && LINE_START_LIST_MARKER_PATTERN.test(lineHead);
  if (caretOnListBullet) {
    return null;
  }
  return { start, end };
}

function countLeadingWhitespace(text: string, start: number, end: number): number {
  let offset = 0;
  while (start + offset < end && WHITESPACE_PATTERN.test(text[start + offset] ?? '')) {
    offset++;
  }
  return offset;
}

function countTrailingWhitespace(text: string, start: number, end: number): number {
  let offset = 0;
  while (end - 1 - offset >= start && WHITESPACE_PATTERN.test(text[end - 1 - offset] ?? '')) {
    offset++;
  }
  return offset;
}

/**
 * Toggles one style over the selection. Fully covered non-empty segments
 * unwrap; anything else wraps. Returns the unchanged inputs on a no-op.
 */
export function toggleStyle(
  buffer: EditorBuffer,
  selection: SelectionRange,
  style: FormatStyle,
): ToggleResult {
  const selectionStart = Math.max(0, Math.min(selection.start, selection.end, buffer.plain.length));
  const selectionEnd = Math.max(
    selectionStart,
    Math.min(Math.max(selection.start, selection.end), buffer.plain.length),
  );
  const unchanged: ToggleResult = {
    buffer,
    selection: { start: selectionStart, end: selectionEnd },
  };
  const styleRanges = rangesForStyle(buffer, style);

  let target: Span = { start: selectionStart, end: selectionEnd };
  if (selectionStart === selectionEnd) {
    const word = wordSpanAtCaret(buffer.plain, selectionStart);
    if (word === null) {
      return unchanged;
    }
    target = word;
  }
  const trimmedStart =
    target.start + countLeadingWhitespace(buffer.plain, target.start, target.end);
  const trimmedEnd = target.end - countTrailingWhitespace(buffer.plain, trimmedStart, target.end);
  if (trimmedStart >= trimmedEnd) {
    return unchanged;
  }

  const spans = splitLineSpans(buffer.plain, trimmedStart, trimmedEnd);
  let ranges = styleRanges;
  for (const span of spans) {
    if (!/[^\s]/.test(buffer.plain.slice(span.start, span.end))) {
      continue;
    }
    const covering = ranges.find((range) => rangeCovers(range, span.start, span.end));
    if (covering !== undefined) {
      ranges = removeSpanFromRanges(ranges, span.start, span.end);
    } else {
      ranges = normalizeRanges(
        [...ranges, { start: span.start, end: span.end }],
        buffer.plain.length,
      );
    }
  }
  if (ranges === styleRanges) {
    return unchanged;
  }
  return {
    buffer: bufferWithStyle(buffer, style, ranges),
    selection: { start: trimmedStart, end: trimmedEnd },
  };
}

/** Toggles bold over the selection (caret-word expansion applies). */
export function toggleBold(buffer: EditorBuffer, selection: SelectionRange): ToggleResult {
  return toggleStyle(buffer, selection, 'bold');
}

/** Toggles italic over the selection (caret-word expansion applies). */
export function toggleItalic(buffer: EditorBuffer, selection: SelectionRange): ToggleResult {
  return toggleStyle(buffer, selection, 'italic');
}
