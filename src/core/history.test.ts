/**
 * Snapshot history: plain+ranges restore with caret preserved, redo dropped
 * on new edits, depth cap enforced.
 */

import { PreconditionError } from './contracts';
import {
  MAX_HISTORY_ENTRIES,
  canRedo,
  canUndo,
  createEditorHistory,
  recordSnapshot,
  redo,
  undo,
} from './history';
import type { EditorSnapshot } from './history';

function snapshot(plain: string, start = 0): EditorSnapshot {
  return {
    plain,
    bold: [{ start: 0, end: plain.length }],
    italic: [],
    selection: { start, end: start },
  };
}

describe('editor history', () => {
  it('restores the previous snapshot with caret and ranges', () => {
    const history = createEditorHistory();
    recordSnapshot(history, snapshot('before', 3));
    const restored = undo(history, snapshot('after', 5));
    expect(restored).toEqual({
      plain: 'before',
      bold: [{ start: 0, end: 6 }],
      italic: [],
      selection: { start: 3, end: 3 },
    });
    expect(canRedo(history)).toBe(true);
  });

  it('redo returns to the state that was undone', () => {
    const history = createEditorHistory();
    const before = snapshot('before');
    const after = snapshot('after');
    recordSnapshot(history, before);
    const restored = undo(history, after);
    expect(redo(history, restored ?? after)).toEqual(after);
  });

  it('returns null on empty undo/redo', () => {
    const history = createEditorHistory();
    expect(undo(history, snapshot('x'))).toBeNull();
    expect(redo(history, snapshot('x'))).toBeNull();
    expect(canUndo(history)).toBe(false);
    expect(canRedo(history)).toBe(false);
  });

  it('drops the redo stack when a new edit lands', () => {
    const history = createEditorHistory();
    recordSnapshot(history, snapshot('one'));
    undo(history, snapshot('two'));
    expect(canRedo(history)).toBe(true);
    recordSnapshot(history, snapshot('three'));
    expect(canRedo(history)).toBe(false);
  });

  it('caps the stack at MAX_HISTORY_ENTRIES', () => {
    const history = createEditorHistory();
    for (let index = 0; index < MAX_HISTORY_ENTRIES + 10; index++) {
      recordSnapshot(history, snapshot(`edit-${index}`));
    }
    expect(history.past).toHaveLength(MAX_HISTORY_ENTRIES);
    expect(history.past[0]?.plain).toBe(`edit-${10}`);
  });

  it('rejects a nullish current snapshot (it would resurface as a null document on redo)', () => {
    const history = createEditorHistory();
    const nullish = null as unknown as EditorSnapshot;
    expect(() => undo(history, nullish)).toThrow(PreconditionError);
    expect(() => redo(history, nullish)).toThrow(PreconditionError);
  });
});
