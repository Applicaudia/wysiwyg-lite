/**
 * Component-internal undo/redo history: plain+ranges snapshots with caret
 * preserved (styles restore with the text they were styled over).
 */

import { requiresNonNullish } from './contracts';
import type { EditorDocument } from './editor';

/** Snapshot depth matches the LoopCloser editor history budget (undo depth, not correctness). */
export const MAX_HISTORY_ENTRIES = 50;

/** A history entry is exactly the document state (buffer plus selection). */
export type EditorSnapshot = EditorDocument;

export interface EditorHistory {
  past: EditorSnapshot[];
  future: EditorSnapshot[];
}

export function createEditorHistory(): EditorHistory {
  return { past: [], future: [] };
}

/** Records the pre-mutation snapshot: future (redo) is dropped. */
export function recordSnapshot(history: EditorHistory, snapshot: EditorSnapshot): void {
  history.past.push(snapshot);
  const overflow = history.past.length - MAX_HISTORY_ENTRIES;
  if (overflow > 0) {
    history.past.splice(0, overflow);
  }
  history.future = [];
}

export function canUndo(history: EditorHistory): boolean {
  return history.past.length > 0;
}

export function canRedo(history: EditorHistory): boolean {
  return history.future.length > 0;
}

/**
 * Restores the most recent snapshot; the current state moves to the redo
 * stack. Returns null when there is nothing to undo (caller keeps state).
 */
export function undo(history: EditorHistory, current: EditorSnapshot): EditorSnapshot | null {
  // A nullish current would be pushed onto the redo stack and resurface as a
  // null document on redo; guard at the history boundary, not at the crash.
  requiresNonNullish(current, 'current document is required');
  const previous = history.past.pop();
  if (previous === undefined) {
    return null;
  }
  history.future.push(current);
  return previous;
}

/** Inverse of undo; returns null when there is nothing to redo. */
export function redo(history: EditorHistory, current: EditorSnapshot): EditorSnapshot | null {
  requiresNonNullish(current, 'current document is required');
  const next = history.future.pop();
  if (next === undefined) {
    return null;
  }
  history.past.push(current);
  return next;
}
