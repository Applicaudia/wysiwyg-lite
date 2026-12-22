/**
 * Editor orchestration: load (parse + canonical emit), text-event
 * reconciliation, toggles, insertion, format queries. Controlled-component
 * wiring (identity guard, callback ordering) is covered in the web mirror
 * suite.
 */

import {
  applyInsertion,
  applyTextReplacement,
  applyToggleFormat,
  getFormatsAt,
  loadDocument,
} from './editor';
import { PreconditionError } from './contracts';
import { BOLD_MARKER, ITALIC_MARKER } from './tokens';

describe('loadDocument', () => {
  it('parses into a plain buffer with caret at the end', () => {
    const loaded = loadDocument(`a ${BOLD_MARKER}b${BOLD_MARKER} c`);
    expect(loaded.document.plain).toBe('a b c');
    expect(loaded.document.bold).toEqual([{ start: 2, end: 3 }]);
    expect(loaded.document.selection).toEqual({ start: 5, end: 5 });
  });

  it('emits canonical markdown once on load for legacy content', () => {
    const loaded = loadDocument('## Notes');
    expect(loaded.document.plain).toBe('Notes');
    expect(loaded.markdown).toBe(`${BOLD_MARKER}Notes${BOLD_MARKER}`);
  });

  it('emits byte-identical markdown for canonical input', () => {
    const source = `a ${BOLD_MARKER}b${BOLD_MARKER} c`;
    expect(loadDocument(source).markdown).toBe(source);
  });
});

describe('applyTextReplacement', () => {
  it('adjusts styled ranges across a mid-buffer edit', () => {
    const loaded = loadDocument(`a ${BOLD_MARKER}XYb${BOLD_MARKER} cZ`);
    // delete ' XY' -> plain 'ab cZ', bold collapses to the surviving 'b' (spike case)
    const change = applyTextReplacement(loaded.document, 'ab cZ');
    expect(change.document.plain).toBe('ab cZ');
    expect(change.document.bold).toEqual([{ start: 1, end: 2 }]);
  });

  it('re-emits canonical markdown for every mutation', () => {
    const loaded = loadDocument('plain');
    const change = applyTextReplacement(loaded.document, `plain ${ITALIC_MARKER}`);
    expect(change.markdown).toBe(`plain \\${ITALIC_MARKER}`);
  });

  it('lands the caret at the splice end', () => {
    const loaded = loadDocument('ab');
    const change = applyTextReplacement(loaded.document, 'abXY');
    expect(change.document.selection).toEqual({ start: 4, end: 4 });
  });

  it('honors an explicit selection override', () => {
    const loaded = loadDocument('ab');
    const change = applyTextReplacement(loaded.document, 'abXY', { start: 2, end: 2 });
    expect(change.document.selection).toEqual({ start: 2, end: 2 });
  });
});

describe('applyToggleFormat', () => {
  it('wraps the caret word in bold and emits the marker syntax', () => {
    const loaded = loadDocument('say hello');
    loaded.document.selection = { start: 7, end: 7 };
    const change = applyToggleFormat(loaded.document, 'bold');
    expect(change.document.bold).toEqual([{ start: 4, end: 9 }]);
    expect(change.markdown).toBe(`say ${BOLD_MARKER}hello${BOLD_MARKER}`);
  });

  it('unwraps when the selection is already covered', () => {
    const loaded = loadDocument(`${BOLD_MARKER}word${BOLD_MARKER}`);
    loaded.document.selection = { start: 0, end: 4 };
    const change = applyToggleFormat(loaded.document, 'bold');
    expect(change.document.bold).toEqual([]);
    expect(change.markdown).toBe('word');
  });

  it('a no-op toggle returns the SAME document object and re-emits unchanged markdown', () => {
    const loaded = loadDocument('a  b');
    loaded.document.selection = { start: 1, end: 2 };
    const change = applyToggleFormat(loaded.document, 'bold');
    expect(change.document).toBe(loaded.document);
    expect(change.markdown).toBe('a  b');
  });

  it('a toggle that only MOVES a same-length range is still a change', () => {
    const loaded = loadDocument('hello world');
    loaded.document.bold = [{ start: 0, end: 11 }];
    loaded.document.selection = { start: 0, end: 5 };
    const change = applyToggleFormat(loaded.document, 'bold');
    expect(change.document.bold).toEqual([{ start: 5, end: 11 }]);
    expect(change.markdown).toBe(`hello${BOLD_MARKER} world${BOLD_MARKER}`);
  });
});

describe('applyInsertion', () => {
  it('inserts at the caret and moves the caret after the text', () => {
    const loaded = loadDocument('ab cd');
    loaded.document.selection = { start: 2, end: 2 };
    const change = applyInsertion(loaded.document, 'XY');
    expect(change.document.plain).toBe('abXY cd');
    expect(change.document.selection).toEqual({ start: 4, end: 4 });
  });

  it('replaces an explicit range', () => {
    const loaded = loadDocument('abcdef');
    const change = applyInsertion(loaded.document, 'XY', { start: 1, end: 4 });
    expect(change.document.plain).toBe('aXYef');
    expect(change.document.selection).toEqual({ start: 3, end: 3 });
  });

  it('grows a bold range that contains the insertion point', () => {
    const loaded = loadDocument(`${BOLD_MARKER}ab cd${BOLD_MARKER}`);
    loaded.document.selection = { start: 2, end: 2 };
    const change = applyInsertion(loaded.document, 'XY');
    expect(change.document.plain).toBe('abXY cd');
    expect(change.document.bold).toEqual([{ start: 0, end: 7 }]);
  });
});

describe('getFormatsAt', () => {
  const loaded = loadDocument(`a ${BOLD_MARKER}${ITALIC_MARKER}bi${ITALIC_MARKER}${BOLD_MARKER} c`);
  // plain: 'a bi c', bold [2,4], italic [2,4]

  it('reports active styles at an offset inside the ranges', () => {
    expect(getFormatsAt(loaded.document, 3)).toEqual({ bold: true, italic: true });
    expect(getFormatsAt(loaded.document, 2)).toEqual({ bold: true, italic: true });
  });

  it('reports no styles outside the ranges', () => {
    expect(getFormatsAt(loaded.document, 1)).toEqual({ bold: false, italic: false });
    expect(getFormatsAt(loaded.document, 5)).toEqual({ bold: false, italic: false });
  });

  it('clamps offsets into the buffer', () => {
    expect(getFormatsAt(loaded.document, -5)).toEqual({ bold: false, italic: false });
    expect(getFormatsAt(loaded.document, 99)).toEqual({ bold: false, italic: false });
  });
});

describe('document boundary guards', () => {
  it('rejects a nullish document on the command paths', () => {
    const nullish = null as unknown as Parameters<typeof applyTextReplacement>[0];
    expect(() => applyTextReplacement(nullish, 'next')).toThrow(PreconditionError);
    expect(() => applyToggleFormat(nullish, 'bold')).toThrow(PreconditionError);
    expect(() => applyInsertion(nullish, 'XY')).toThrow(PreconditionError);
    expect(() => getFormatsAt(nullish, 0)).toThrow(PreconditionError);
  });
});
