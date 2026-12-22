/**
 * Web mirror + controlled-component semantics (load-bearing, per AGENTS.md):
 * identity guard, update-loop prevention, callback ordering, command ref,
 * history, decorations, dev font probe.
 */

import { act, fireEvent, render, screen } from '@testing-library/react';
import type { RenderResult } from '@testing-library/react';
import { createRef } from 'react';
import type { RefObject } from 'react';
import { MarkdownWysiwygWeb } from './MarkdownWysiwygWeb';
import type { MarkdownWysiwygCommands } from '../components/types';
import type { SelectionRange } from '../core/types';
import { BOLD_MARKER, ITALIC_MARKER } from '../core/tokens';

function getTextarea(): HTMLTextAreaElement {
  const element = screen.getByRole('textbox');
  return element as HTMLTextAreaElement;
}

/** Renders the component, returns the latest onChangeMarkdown calls + a rerender helper. */
function setup(props: { value: string; decorations?: { start: number; end: number }[] }) {
  const emitted: string[] = [];
  const ref = createRef<MarkdownWysiwygCommands>();
  const selectionRef: RefObject<SelectionRange | null> = createRef<SelectionRange | null>();
  let currentValue = props.value;
  const currentView: { view?: RenderResult } = {};
  const handleChange = (markdown: string) => {
    emitted.push(markdown);
    currentValue = markdown;
    currentView.view?.rerender(
      <MarkdownWysiwygWeb
        ref={ref}
        value={currentValue}
        onChangeMarkdown={handleChange}
        decorations={props.decorations}
        selectionRef={selectionRef}
      />,
    );
  };
  const view = render(
    <MarkdownWysiwygWeb
      ref={ref}
      value={currentValue}
      onChangeMarkdown={handleChange}
      decorations={props.decorations}
      selectionRef={selectionRef}
    />,
  );
  currentView.view = view;
  return { emitted, ref, view, selectionRef };
}

describe('MarkdownWysiwygWeb (web mirror)', () => {
  it('renders the plain buffer without markup in the input', () => {
    setup({ value: `a ${BOLD_MARKER}b${BOLD_MARKER} c` });
    expect(getTextarea().value).toBe('a b c');
  });

  it('emits canonical markdown once when the raw value needed canonicalization', () => {
    const { emitted } = setup({ value: '## Notes' });
    expect(emitted).toEqual([`${BOLD_MARKER}Notes${BOLD_MARKER}`]);
  });

  it('does not emit on load when the value is already canonical', () => {
    const { emitted } = setup({ value: `a ${BOLD_MARKER}b${BOLD_MARKER} c` });
    expect(emitted).toEqual([]);
  });

  it('fires onChangeMarkdown exactly once per keystroke and never reloads from its own emit', () => {
    const { emitted } = setup({ value: 'ab' });
    expect(emitted).toEqual([]);
    fireEvent.change(getTextarea(), { target: { value: 'abX' } });
    expect(emitted).toEqual(['abX']);
    fireEvent.change(getTextarea(), { target: { value: 'abXY' } });
    expect(emitted).toEqual(['abX', 'abXY']);
    expect(getTextarea().value).toBe('abXY');
  });

  it('escapes literal markdown characters typed or pasted into the buffer (paste is plain text)', () => {
    const { emitted } = setup({ value: 'result:' });
    fireEvent.change(getTextarea(), { target: { value: `result: 2 ${ITALIC_MARKER} 3` } });
    expect(emitted).toEqual([`result: 2 \\${ITALIC_MARKER} 3`]);
  });

  it('reloads the buffer when an external value differs from the last emit', () => {
    const emitted: string[] = [];
    const view = render(
      <MarkdownWysiwygWeb value="one" onChangeMarkdown={(markdown) => emitted.push(markdown)} />,
    );
    view.rerender(
      <MarkdownWysiwygWeb value="two" onChangeMarkdown={(markdown) => emitted.push(markdown)} />,
    );
    expect(getTextarea().value).toBe('two');
    expect(emitted).toEqual([]);
  });

  it('keeps canonicalization emission stable across an external no-op value round trip', () => {
    const emitted: string[] = [];
    const canonical = `${BOLD_MARKER}Notes${BOLD_MARKER}`;
    const view = render(
      <MarkdownWysiwygWeb
        value={canonical}
        onChangeMarkdown={(markdown) => emitted.push(markdown)}
      />,
    );
    view.rerender(
      <MarkdownWysiwygWeb
        value={canonical}
        onChangeMarkdown={(markdown) => emitted.push(markdown)}
      />,
    );
    expect(emitted).toEqual([]);
    expect(getTextarea().value).toBe('Notes');
  });

  it('toggleBold via the ref wraps the caret word and emits once', () => {
    const { emitted, ref } = setup({ value: 'say hello' });
    const commands = ref.current;
    expect(commands).not.toBeNull();
    act(() => {
      commands?.setSelection({ start: 7, end: 7 });
      commands?.toggleBold();
    });
    expect(emitted).toEqual([`say ${BOLD_MARKER}hello${BOLD_MARKER}`]);
    expect(getTextarea().value).toBe('say hello');
  });

  it('undo via the ref restores text and ranges, redo returns forward', () => {
    const { emitted, ref } = setup({ value: 'one' });
    fireEvent.change(getTextarea(), { target: { value: 'one two' } });
    expect(emitted).toEqual(['one two']);
    act(() => {
      ref.current?.undo();
    });
    expect(getTextarea().value).toBe('one');
    expect(emitted).toEqual(['one two', 'one']);
    act(() => {
      ref.current?.redo();
    });
    expect(getTextarea().value).toBe('one two');
  });

  it('setSelection, getSelection, insertText and getFormatsAt work in plain currency', () => {
    const { ref } = setup({ value: `${BOLD_MARKER}bold${BOLD_MARKER} plain` });
    const commands = ref.current;
    expect(commands?.getSelection()).toEqual({ start: 10, end: 10 });
    act(() => {
      commands?.setSelection({ start: 2, end: 2 });
    });
    const afterSelect = ref.current;
    expect(afterSelect?.getSelection()).toEqual({ start: 2, end: 2 });
    expect(afterSelect?.getFormatsAt(2)).toEqual({ bold: true, italic: false });
    expect(afterSelect?.getFormatsAt(7)).toEqual({ bold: false, italic: false });
    act(() => {
      afterSelect?.setSelection({ start: 4, end: 4 });
    });
    // Commands are tick-separated in real usage: each runs against the
    // selection state of its own render.
    act(() => {
      ref.current?.insertText('X');
    });
    expect(getTextarea().value).toBe('boldX plain');
    expect(ref.current?.getSelection()).toEqual({ start: 5, end: 5 });
  });

  it('keeps the selectionRef current in plain-buffer offsets', () => {
    const { ref, selectionRef } = setup({ value: 'abc' });
    act(() => {
      ref.current?.setSelection({ start: 1, end: 2 });
    });
    expect(selectionRef.current).toEqual({ start: 1, end: 2 });
  });

  it('reports platform selection events through onSelect in plain offsets', () => {
    const { selectionRef, ref } = setup({ value: 'abcdef' });
    const textarea = getTextarea();
    textarea.focus();
    textarea.setSelectionRange(1, 3);
    fireEvent.select(textarea);
    expect(selectionRef.current).toEqual({ start: 1, end: 3 });
    expect(ref.current?.getSelection()).toEqual({ start: 1, end: 3 });
  });

  it('renders decorations as composed overlay segments', () => {
    const { container } = render(
      <MarkdownWysiwygWeb
        value={`a ${BOLD_MARKER}b${BOLD_MARKER} c`}
        onChangeMarkdown={() => undefined}
        decorations={[{ start: 2, end: 3 }]}
      />,
    );
    const overlay = container.querySelector('div[aria-hidden]');
    expect(overlay).not.toBeNull();
    expect(overlay?.textContent).toBe('a b c');
    const underlined = Array.from(overlay?.querySelectorAll('span') ?? []).filter(
      (span) => span.style.textDecorationLine === 'underline',
    );
    expect(underlined).toHaveLength(1);
    expect(underlined[0]?.textContent).toBe('b');
  });

  it('wraps each styled run in its own overlay span', () => {
    const { container } = render(
      <MarkdownWysiwygWeb
        value={`x ${BOLD_MARKER}b${BOLD_MARKER} ${ITALIC_MARKER}i${ITALIC_MARKER}`}
        onChangeMarkdown={() => undefined}
      />,
    );
    const overlay = container.querySelector('div[aria-hidden]');
    const spans = Array.from(overlay?.querySelectorAll('span') ?? []);
    const weights = spans.map((span) => span.style.fontWeight);
    expect(weights).toContain('700');
    expect(spans.some((span) => span.style.fontStyle === 'italic')).toBe(true);
  });
});

describe('dev font assertion (web)', () => {
  let warnSpy: jest.SpyInstance;

  beforeEach(() => {
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    warnSpy.mockRestore();
    // Silence React's act() warning noise between suites.
    warnSpy.mockClear();
  });

  it('warns when the font is a proportional fallback', () => {
    // W-run narrower set than i-run: same length, different width = not mono;
    // cells match so the bold check passes first.
    const measure = jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      font: '',
      measureText: (text: string) => ({
        width: text.includes('W') ? 80 : text.includes('i') ? 50 : 100,
      }),
    } as unknown as CanvasRenderingContext2D);
    render(
      <MarkdownWysiwygWeb value="x" onChangeMarkdown={() => undefined} fontFamily="Roboto Mono" />,
    );
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('not a fixed-width font'));
    measure.mockRestore();
  });

  it('warns when bold cells differ from regular cells', () => {
    // Cells measure differently per weight (tracked via context.font); runs
    // measure equal so the monospace check passes first.
    const contextStub = {
      font: '',
      measureText: (text: string) => ({
        width: text.includes('M') && contextStub.font.includes('bold') ? 95 : 100,
      }),
    };
    const measure = jest
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(contextStub as unknown as CanvasRenderingContext2D);
    render(
      <MarkdownWysiwygWeb value="x" onChangeMarkdown={() => undefined} fontFamily="monospace" />,
    );
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('bold cell width differs'));
    measure.mockRestore();
  });

  it('stays silent when no canvas context exists (jsdom default)', () => {
    render(
      <MarkdownWysiwygWeb value="x" onChangeMarkdown={() => undefined} fontFamily="monospace" />,
    );
    expect(warnSpy).not.toHaveBeenCalled();
  });
});

describe('MarkdownWysiwygWeb consumer seams (focus, selection callback, placeholder, fill, scroll)', () => {
  it('exposes focus() on the command ref and focuses the textarea', () => {
    const ref = createRef<MarkdownWysiwygCommands>();
    render(<MarkdownWysiwygWeb ref={ref} value="ab" onChangeMarkdown={() => undefined} />);
    const element = getTextarea();
    const focusSpy = jest.spyOn(element, 'focus');
    ref.current?.focus();
    expect(focusSpy).toHaveBeenCalled();
  });

  it('reports selection changes through onSelectionChange (platform + command moves)', () => {
    const selections: SelectionRange[] = [];
    const ref = createRef<MarkdownWysiwygCommands>();
    render(
      <MarkdownWysiwygWeb
        ref={ref}
        value="abcd"
        onChangeMarkdown={() => undefined}
        onSelectionChange={(next) => selections.push({ ...next })}
      />,
    );
    const element = getTextarea();
    fireEvent.change(element, { target: { value: 'abcdef' } });
    // Typing commits a caret move (insertion end) through the callback.
    expect(selections.at(-1)).toEqual({ start: 6, end: 6 });
    // A command-driven caret move reports through the same callback.
    ref.current?.setSelection({ start: 2, end: 4 });
    expect(selections.at(-1)).toEqual({ start: 2, end: 4 });
  });

  it('renders the placeholder while the buffer is empty', () => {
    render(
      <MarkdownWysiwygWeb
        value=""
        onChangeMarkdown={() => undefined}
        placeholder="Write your notes..."
      />,
    );
    expect(getTextarea().placeholder).toBe('Write your notes...');
  });

  it('stretches surface and input when fillContainer is set', () => {
    render(<MarkdownWysiwygWeb value="ab" onChangeMarkdown={() => undefined} fillContainer />);
    const textarea = getTextarea();
    expect(textarea.style.flexGrow).toBe('1');
    // The surface is the textarea's offset parent: stretched via height 100%.
    const surface = textarea.parentElement as HTMLElement;
    expect(surface.style.height).toBe('100%');
  });

  it('translates the overlay against the input scroll offset (scroll sync)', () => {
    render(<MarkdownWysiwygWeb value="line1\nline2" onChangeMarkdown={() => undefined} />);
    const textarea = getTextarea();
    const overlay = textarea.previousElementSibling as HTMLElement;
    expect(overlay.style.transform).toBe('');
    fireEvent.scroll(textarea, { target: { scrollTop: 42 } });
    expect(overlay.style.transform).toBe('translateY(-42px)');
  });
});
