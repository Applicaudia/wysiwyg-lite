/**
 * Platform-neutral editor orchestration: pure snapshot-in/snapshot-out
 * document transitions. No React, no platform SDK. The component shell wires
 * these into state; platform mirrors only bind input/overlay primitives.
 */

import { requires, requiresNonNullish } from './contracts';
import { markdownToPlainRanges, plainRangesToMarkdown } from './markdown';
import { adjustRangesForReplacement, clampRange, rangeCovers } from './ranges';
import { toggleStyle } from './toggles';
import type { EditorBuffer, FormatStyle, SelectionRange, StyleRange } from './types';

/** The document state the component owns: buffer plus current selection. */
export interface EditorDocument extends EditorBuffer {
  selection: SelectionRange;
}

export interface DocumentChange {
  document: EditorDocument;
  /** Canonical markdown for the new document; emitted to the parent exactly once per mutation. */
  markdown: string;
}

export interface LoadedDocument {
  document: EditorDocument;
  /** Canonical markdown of the loaded buffer; emitted once on load (canonicalization pass). */
  markdown: string;
}

/** Loads a markdown string into a fresh document; caret rests at the buffer end. */
export function loadDocument(markdown: string): LoadedDocument {
  const parsed = markdownToPlainRanges(markdown);
  const document: EditorDocument = {
    plain: parsed.plain,
    bold: parsed.bold,
    italic: parsed.italic,
    selection: { start: parsed.plain.length, end: parsed.plain.length },
  };
  return { document, markdown: plainRangesToMarkdown(parsed.plain, parsed.bold, parsed.italic) };
}

export function emitDocument(document: EditorDocument): string {
  return plainRangesToMarkdown(document.plain, document.bold, document.italic);
}

/**
 * Reconciles a text event (typing, paste, IME commit, native echo, platform
 * undo) into the document: the diff-and-adjust rule maps style ranges into
 * the new text, and the caret lands at the splice end (the platform selection
 * event corrects it immediately after).
 */
export function applyTextReplacement(
  document: EditorDocument,
  nextPlain: string,
  selection?: SelectionRange,
): DocumentChange {
  requiresNonNullish(document, 'document is required');
  requires(typeof nextPlain === 'string', 'nextPlain must be a string');
  const bold = adjustRangesForReplacement(document.plain, nextPlain, document.bold);
  const italic = adjustRangesForReplacement(document.plain, nextPlain, document.italic);
  const nextSelection = selection ?? spliceCaret(document.plain, nextPlain);
  const nextDocument: EditorDocument = {
    plain: nextPlain,
    bold,
    italic,
    selection: clampRange(nextSelection, nextPlain.length),
  };
  return { document: nextDocument, markdown: emitDocument(nextDocument) };
}

/**
 * Caret at the replacement splice end in the NEW text, derived from the
 * unconstrained common suffix (end of the changed region). Best-effort only:
 * the platform selection event corrects the caret immediately after.
 */
function spliceCaret(oldText: string, newText: string): SelectionRange {
  let suffixLen = 0;
  const maxSuffixLen = Math.min(oldText.length, newText.length);
  while (
    suffixLen < maxSuffixLen &&
    oldText[oldText.length - 1 - suffixLen] === newText[newText.length - 1 - suffixLen]
  ) {
    suffixLen++;
  }
  const caret = newText.length - suffixLen;
  return { start: caret, end: caret };
}

/** Applies a format toggle (caret-word expansion, per-line rules); selection tracks the content. */
export function applyToggleFormat(document: EditorDocument, style: FormatStyle): DocumentChange {
  requiresNonNullish(document, 'document is required');
  const toggled = toggleStyle(document, document.selection, style);
  const nextDocument: EditorDocument = { ...toggled.buffer, selection: toggled.selection };
  // A no-op toggle (no word under the caret) must not touch history (a
  // snapshot would drop the redo stack) nor emit.
  if (
    nextDocument.plain === document.plain &&
    sameRanges(nextDocument.bold, document.bold) &&
    sameRanges(nextDocument.italic, document.italic) &&
    nextDocument.selection.start === document.selection.start &&
    nextDocument.selection.end === document.selection.end
  ) {
    return { document, markdown: emitDocument(document) };
  }
  return { document: nextDocument, markdown: emitDocument(nextDocument) };
}

/** Order-sensitive range equality (note-sized buffers; runs are short). */
function sameRanges(a: StyleRange[], b: StyleRange[]): boolean {
  return (
    a.length === b.length &&
    a.every((range, index) => range.start === b[index]?.start && range.end === b[index]?.end)
  );
}

/** Inserts plain text at the selection (or at an explicit range); paste is plain text by design. */
export function applyInsertion(
  document: EditorDocument,
  text: string,
  range?: SelectionRange,
): DocumentChange {
  requiresNonNullish(document, 'document is required');
  requires(typeof text === 'string', 'text must be a string');
  const target = range ?? document.selection;
  const start = Math.max(0, Math.min(target.start, target.end, document.plain.length));
  const end = Math.max(start, Math.min(Math.max(target.start, target.end), document.plain.length));
  const nextPlain = document.plain.slice(0, start) + text + document.plain.slice(end);
  const caretAfterInsert = start + text.length;
  const selection: SelectionRange = { start: caretAfterInsert, end: caretAfterInsert };
  return applyTextReplacement(document, nextPlain, selection);
}

/** Whether the format styles are active at a plain-buffer offset (caret queries). */
export function getFormatsAt(
  document: EditorDocument,
  offset: number,
): { bold: boolean; italic: boolean } {
  requiresNonNullish(document, 'document is required');
  const position = Math.max(0, Math.min(offset, document.plain.length));
  return {
    bold: document.bold.some((range) => rangeCovers(range, position, position)),
    italic: document.italic.some((range) => rangeCovers(range, position, position)),
  };
}
