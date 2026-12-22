/**
 * The markdown <-> plain+ranges converter (spike-proven model, 26/26 lossless
 * plus canonical-stable for malformed input).
 *
 * Scan (markdown -> plain + bold[]/italic[]): greedy `**` toggles bold first,
 * then a leftover `*` toggles italic (so `***` composes to open/close both).
 * A backslash escapes the next character. A line matching `#+ ` (hashes then
 * whitespace) is a legacy HEADING line: the hash prefix is dropped and the
 * line content becomes a full-line bold range (re-emitted as `**content**`).
 *
 * Emit (plain + ranges -> markdown): event walk over range boundaries; closes
 * before opens at the same offset, italic-closes before bold-closes,
 * bold-opens before italic-opens; literal `*` and `\` are re-escaped.
 *
 * Canonicalization contract: emitting a parse of malformed input (unclosed
 * markers, hashless-conversion headings) re-escapes or converts it, and the
 * output is STABLE: plainRangesToMarkdown(parse(emit(parse(md)))) ===
 * emit(parse(md)). Golden fixtures pin both the exact cases and stability.
 */

import { ensures, requires } from './contracts';
import { normalizeRanges } from './ranges';
import { BOLD_MARKER, EMPHASIS_CHAR, ESCAPE_CHAR, ITALIC_MARKER } from './tokens';
import type { StyleRange } from './types';

/**
 * Legacy heading line: one or more `#` at line start followed by whitespace.
 * `####tag` (no whitespace) is NOT a heading; the hashes stay literal text.
 */
const HEADING_LINE_PREFIX_PATTERN = /^#+[ \t]+/;

export interface MarkdownParseResult {
  /** The plain editing buffer the user sees. */
  plain: string;
  bold: StyleRange[];
  italic: StyleRange[];
  /**
   * plainToMarkdown[k] is the markdown offset that plain character k came
   * from. Nondecreasing; synthesized characters (unclosed-marker literals)
   * map to the markdown length. Length is always plain.length + 1.
   */
  plainToMarkdown: number[];
  /** Source markdown length (the end-of-buffer position). */
  markdownLength: number;
}

/** Mutable scanner state carried across lines (markers may span newlines). */
interface ScanState {
  plainChars: string[];
  sourceOffsets: number[];
  bold: StyleRange[];
  italic: StyleRange[];
  openBoldStart: number | null;
  openItalicStart: number | null;
}

/**
 * Parses markdown into the plain buffer + style ranges + index map. The only
 * always-on boundary validation here (input is untrusted from consumers).
 */
export function markdownToPlainRanges(markdown: string): MarkdownParseResult {
  requires(typeof markdown === 'string', 'markdown must be a string');
  const state: ScanState = {
    plainChars: [],
    sourceOffsets: [],
    bold: [],
    italic: [],
    openBoldStart: null,
    openItalicStart: null,
  };
  let lineStartOffset = 0;
  let isFirstLine = true;
  for (const line of markdown.split('\n')) {
    // The newline BETWEEN this line and the previous one is a plain character
    // sourced at its own offset (markers may span newlines).
    if (!isFirstLine) {
      state.plainChars.push('\n');
      state.sourceOffsets.push(lineStartOffset - 1);
    }
    isFirstLine = false;
    const headingPrefix = HEADING_LINE_PREFIX_PATTERN.exec(line);
    if (headingPrefix !== null) {
      scanHeadingContent(markdown, line, headingPrefix[0].length, lineStartOffset, state);
    } else {
      scanInline(markdown, lineStartOffset, lineStartOffset + line.length, state);
    }
    lineStartOffset += line.length + 1;
  }
  finalizeUnclosedMarkers(state, markdown.length);
  const result: MarkdownParseResult = {
    plain: state.plainChars.join(''),
    bold: normalizeRanges(state.bold, state.plainChars.length),
    italic: normalizeRanges(state.italic, state.plainChars.length),
    plainToMarkdown: [...state.sourceOffsets, markdown.length],
    markdownLength: markdown.length,
  };
  ensures(
    result.plainToMarkdown.length === result.plain.length + 1,
    'index map must cover the plain buffer (plain.length + 1 entries)',
  );
  return result;
}

function scanHeadingContent(
  markdown: string,
  line: string,
  prefixLength: number,
  lineStartOffset: number,
  state: ScanState,
): void {
  const contentStart = lineStartOffset + prefixLength;
  const contentEnd = lineStartOffset + line.length;
  const contentStartPlainIndex = state.plainChars.length;
  scanInline(markdown, contentStart, contentEnd, state);
  const contentEndPlainIndex = state.plainChars.length;
  if (contentEndPlainIndex > contentStartPlainIndex) {
    state.bold.push({ start: contentStartPlainIndex, end: contentEndPlainIndex });
  }
}

/** Inline scanner over [from, to); escape, bold-toggle, italic-toggle rules. */
function scanInline(markdown: string, from: number, to: number, state: ScanState): void {
  let offset = from;
  while (offset < to) {
    const char = markdown.charAt(offset);
    if (char === ESCAPE_CHAR) {
      if (offset + 1 < to) {
        state.plainChars.push(markdown.charAt(offset + 1));
        state.sourceOffsets.push(offset + 1);
        offset += 2;
      } else {
        // Trailing escape at a segment end stays a literal backslash.
        state.plainChars.push(ESCAPE_CHAR);
        state.sourceOffsets.push(offset);
        offset += 1;
      }
      continue;
    }
    const plainIndex = state.plainChars.length;
    const isDoubleMarker =
      char === EMPHASIS_CHAR && offset + 1 < to && markdown.charAt(offset + 1) === EMPHASIS_CHAR;
    if (isDoubleMarker) {
      if (state.openBoldStart !== null) {
        state.bold.push({ start: state.openBoldStart, end: plainIndex });
        state.openBoldStart = null;
      } else {
        state.openBoldStart = plainIndex;
      }
      offset += BOLD_MARKER.length;
      continue;
    }
    if (char === EMPHASIS_CHAR) {
      if (state.openItalicStart !== null) {
        state.italic.push({ start: state.openItalicStart, end: plainIndex });
        state.openItalicStart = null;
      } else {
        state.openItalicStart = plainIndex;
      }
      offset += ITALIC_MARKER.length;
      continue;
    }
    state.plainChars.push(char);
    state.sourceOffsets.push(offset);
    offset += 1;
  }
}

/** Unclosed markers become literal stars at the buffer end (canonicalized on emit). */
function finalizeUnclosedMarkers(state: ScanState, markdownLength: number): void {
  const appendLiteralStar = () => {
    state.plainChars.push(EMPHASIS_CHAR);
    state.sourceOffsets.push(markdownLength);
  };
  if (state.openBoldStart !== null) {
    appendLiteralStar();
    appendLiteralStar();
    state.openBoldStart = null;
  }
  if (state.openItalicStart !== null) {
    appendLiteralStar();
    state.openItalicStart = null;
  }
}

/** Maps plain buffer text into markdown with literal `*`/`\` escaped. */
function escapePlainText(text: string): string {
  return text
    .split(ESCAPE_CHAR)
    .join(`${ESCAPE_CHAR}${ESCAPE_CHAR}`)
    .split(EMPHASIS_CHAR)
    .join(`${ESCAPE_CHAR}${EMPHASIS_CHAR}`);
}

/**
 * Serializes the plain buffer + style ranges back to markdown. Deterministic
 * and canonical-stable: calling it on the parse of its own output reproduces
 * the same bytes.
 */
export function plainRangesToMarkdown(
  plain: string,
  bold: StyleRange[],
  italic: StyleRange[],
): string {
  requires(typeof plain === 'string', 'plain must be a string');
  requires(Array.isArray(bold) && Array.isArray(italic), 'ranges must be arrays');
  requires(bold.every(isWellFormedRange), 'bold ranges must be well-formed');
  requires(italic.every(isWellFormedRange), 'italic ranges must be well-formed');
  // Emission event ordering at equal offsets: close italic, close bold, open
  // bold, open italic. Closes sort first so adjacent ranges re-scan cleanly
  // (a `****` run reads as close+open), and a bold-open before an italic-open
  // makes `***` compose to open-bold-then-italic, mirroring the scanner.
  const EVENT_RANK_CLOSE_ITALIC = 0;
  const EVENT_RANK_CLOSE_BOLD = 1;
  const EVENT_RANK_OPEN_BOLD = 2;
  const EVENT_RANK_OPEN_ITALIC = 3;
  interface EmissionEvent {
    offset: number;
    rank: number;
    marker: string;
  }
  const events: EmissionEvent[] = [];
  for (const range of bold) {
    events.push({ offset: range.start, rank: EVENT_RANK_OPEN_BOLD, marker: BOLD_MARKER });
    events.push({ offset: range.end, rank: EVENT_RANK_CLOSE_BOLD, marker: BOLD_MARKER });
  }
  for (const range of italic) {
    events.push({ offset: range.start, rank: EVENT_RANK_OPEN_ITALIC, marker: ITALIC_MARKER });
    events.push({ offset: range.end, rank: EVENT_RANK_CLOSE_ITALIC, marker: ITALIC_MARKER });
  }
  events.sort((a, b) => a.offset - b.offset || a.rank - b.rank);
  let markdown = '';
  let cursor = 0;
  for (const event of events) {
    markdown += escapePlainText(plain.slice(cursor, event.offset));
    markdown += event.marker;
    cursor = event.offset;
  }
  markdown += escapePlainText(plain.slice(cursor));
  return markdown;
}

/** A range the emitter can walk: non-negative start, ordered edges. */
function isWellFormedRange(range: StyleRange): boolean {
  return range.start >= 0 && range.end >= range.start;
}

/** Markdown offset for a plain buffer index (end position maps to markdown length). */
export function plainIndexToMarkdownIndex(result: MarkdownParseResult, plainIndex: number): number {
  requires(plainIndex >= 0 && plainIndex <= result.plain.length, 'plainIndex out of buffer bounds');
  let walked = 0;
  for (const offset of result.plainToMarkdown) {
    if (walked === plainIndex) {
      return offset;
    }
    walked++;
  }
  return result.markdownLength;
}

/**
 * Plain buffer index for a markdown offset: the number of plain characters
 * SOURCED STRICTLY BEFORE that offset. An offset pointing at a character maps
 * to that character's plain index; offsets inside a marker map to the plain
 * position where the marker sat; offsets inside a dropped heading prefix map
 * to the start of the heading content. Linear walk over the source map
 * (buffers are note-sized; the map is built per load, not per keystroke).
 */
export function markdownIndexToPlainIndex(
  result: MarkdownParseResult,
  markdownIndex: number,
): number {
  requires(
    markdownIndex >= 0 && markdownIndex <= result.markdownLength,
    'markdownIndex out of bounds',
  );
  if (markdownIndex === result.markdownLength) {
    return result.plainToMarkdown.length - 1;
  }
  let plainIndex = 0;
  for (const sourceOffset of result.plainToMarkdown) {
    if (sourceOffset >= markdownIndex) {
      return plainIndex;
    }
    plainIndex++;
  }
  return plainIndex;
}
