/**
 * The shared React component shell consumed by both platform mirrors
 * (docs/guidelines-typescript.md section 6): mirrors bind input/overlay
 * primitives; ALL orchestration (identity guard, emission, history, commands)
 * lives here, and all offset math lives in core.
 */

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  applyInsertion,
  applyTextReplacement,
  applyToggleFormat,
  emitDocument,
  getFormatsAt,
  loadDocument,
} from '../core/editor';
import type { EditorDocument } from '../core/editor';
import type { EditorSnapshot } from '../core/history';
import {
  canRedo as historyCanRedo,
  canUndo as historyCanUndo,
  createEditorHistory,
  recordSnapshot,
  redo as historyRedo,
  undo as historyUndo,
} from '../core/history';
import { DEFAULT_FONT_FAMILY } from '../core/tokens';
import { clampRange, computeRenderSegments } from '../core/ranges';
import { isDevBuild } from '../core/devMode';
import type { SelectionRange } from '../core/types';
import type { EditorStyleTokens } from '../tokens';
import type { InputFocusHandle, WysiwygPrimitives } from './primitives';
import type { MarkdownWysiwygCommands, MarkdownWysiwygProps } from './types';

export function createMarkdownWysiwyg(primitives: WysiwygPrimitives) {
  const MarkdownWysiwygImpl = forwardRef<MarkdownWysiwygCommands, MarkdownWysiwygProps>(
    function MarkdownWysiwygImpl(props, ref) {
      const tokens: EditorStyleTokens = {
        ...props.styles,
        fontFamily: props.styles?.fontFamily ?? props.fontFamily ?? DEFAULT_FONT_FAMILY,
      };

      const [buffer, setBuffer] = useState<{ document: EditorDocument; emitted: string }>(() => {
        const loaded = loadDocument(props.value);
        return { document: loaded.document, emitted: loaded.markdown };
      });
      const [selection, setSelection] = useState<SelectionRange>(buffer.document.selection);
      const historyRef = useRef(createEditorHistory());
      // Same-tick command chains (setSelection then toggleBold in one event
      // handler) must read fresh state, not the last render's closure: these
      // refs are written synchronously by every mutation and re-synced each
      // render (reload paths assign buffer/selection state, which lands here).
      const bufferRef = useRef(buffer.document);
      bufferRef.current = buffer.document;
      const liveSelectionRef = useRef<SelectionRange>(selection);
      liveSelectionRef.current = selection;
      // Input scroll offset (px): the overlay paints the full buffer, so it
      // must translate against the input's scroll to stay glyph-aligned.
      const [scrollOffsetY, setScrollOffsetY] = useState(0);
      const handleScroll = (offsetY: number): void => {
        setScrollOffsetY((previous) => (previous === offsetY ? previous : offsetY));
      };
      // Focus handle the input primitive registers; routes the focus() command.
      const inputHandleRef = useRef<InputFocusHandle | null>(null);

      // Identity guard (controlled-component contract): the parent NEVER feeds
      // the per-keystroke emit back in. A CHANGED `value` that also differs
      // from the last emitted markdown is a genuine external reload; it
      // rebuilds the buffer synchronously during render (no async window) and
      // resets history, because a reloaded document is not a continuation of
      // the old one. Two exclusions keep this loop-free:
      // - value === emitted: it is this component's own emit echoed back;
      // - value === previous value: a non-adopting parent re-renders with the
      //   same raw value (e.g. the pre-canonicalization string); reloading it
      //   every render would loop. The buffer keeps its canonical content.
      const previousValueRef = useRef(props.value);
      // Explicit parent-requested rebuild (reloadKey bump): restores the
      // buffer from the current value without a value change.
      const previousReloadKeyRef = useRef(props.reloadKey);
      const rebuildFrom = (value: string): void => {
        historyRef.current = createEditorHistory();
        const loaded = loadDocument(value);
        bufferRef.current = loaded.document;
        liveSelectionRef.current = loaded.document.selection;
        setBuffer({ document: loaded.document, emitted: loaded.markdown });
        setSelection(loaded.document.selection);
      };
      if (props.reloadKey !== previousReloadKeyRef.current) {
        rebuildFrom(props.value);
      }
      previousReloadKeyRef.current = props.reloadKey;
      if (props.value !== previousValueRef.current && props.value !== buffer.emitted) {
        rebuildFrom(props.value);
      }
      previousValueRef.current = props.value;

      // Load emission (canonicalization pass): on the first commit, emit the
      // canonical markdown once when it differs from the raw value, so the
      // parent can reset its baseline WITHOUT marking dirty. No-op when the
      // value is already canonical.
      const loadEmittedRef = useRef(false);
      useEffect(() => {
        if (loadEmittedRef.current) {
          return;
        }
        loadEmittedRef.current = true;
        if (buffer.emitted !== props.value) {
          props.onChangeMarkdown(buffer.emitted);
        }
      }, [buffer.emitted, props]);

      const selectionRef = props.selectionRef;
      useEffect(() => {
        if (selectionRef) {
          selectionRef.current = selection;
        }
      }, [selectionRef, selection]);

      const commit = (change: ReturnType<typeof applyTextReplacement>): void => {
        recordSnapshot(historyRef.current, bufferRef.current);
        bufferRef.current = change.document;
        liveSelectionRef.current = change.document.selection;
        setBuffer({ document: change.document, emitted: change.markdown });
        setSelection(change.document.selection);
        props.onChangeMarkdown(change.markdown);
        props.onSelectionChange?.(change.document.selection);
      };

      const handleTextChange = (text: string): void => {
        commit(applyTextReplacement(buffer.document, text));
      };

      const handleSelectionChange = (next: SelectionRange): void => {
        const clamped = clampRange(next, bufferRef.current.plain.length);
        const selectionChanged =
          clamped.start !== liveSelectionRef.current.start ||
          clamped.end !== liveSelectionRef.current.end;
        if (selectionChanged) {
          liveSelectionRef.current = clamped;
          setSelection(clamped);
          props.onSelectionChange?.(clamped);
        }
      };

      const restore = (snapshot: EditorSnapshot): void => {
        const document: EditorDocument = { ...snapshot };
        const markdown = emitDocument(document);
        bufferRef.current = document;
        liveSelectionRef.current = document.selection;
        setBuffer({ document, emitted: markdown });
        setSelection(document.selection);
        props.onChangeMarkdown(markdown);
        props.onSelectionChange?.(document.selection);
      };

      // Commands always operate on the document with the LIVE selection
      // merged in, read through the synchronous refs so same-tick chains see
      // fresh state.
      const liveDocument = (): EditorDocument => ({
        ...bufferRef.current,
        selection: liveSelectionRef.current,
      });
      useImperativeHandle(ref, () => ({
        getSelection: () => liveSelectionRef.current,
        setSelection: (target: SelectionRange) => {
          const clamped = clampRange(target, bufferRef.current.plain.length);
          liveSelectionRef.current = clamped;
          setSelection(clamped);
          props.onSelectionChange?.(clamped);
        },
        insertText: (text: string, range?: SelectionRange) => {
          commit(applyInsertion(liveDocument(), text, range));
        },
        toggleBold: () => {
          const before = liveDocument();
          const change = applyToggleFormat(before, 'bold');
          // applyToggleFormat returns the ORIGINAL document on a no-op: skip
          // the commit so a stray press cannot drop the redo stack or emit.
          if (change.document !== before) {
            commit(change);
          }
        },
        toggleItalic: () => {
          const before = liveDocument();
          const change = applyToggleFormat(before, 'italic');
          if (change.document !== before) {
            commit(change);
          }
        },
        getFormatsAt: (offset: number) => getFormatsAt(bufferRef.current, offset),
        undo: () => {
          const restored = historyUndo(historyRef.current, bufferRef.current);
          if (restored !== null) {
            restore(restored);
          }
        },
        redo: () => {
          const restored = historyRedo(historyRef.current, bufferRef.current);
          if (restored !== null) {
            restore(restored);
          }
        },
        canUndo: () => historyCanUndo(historyRef.current),
        canRedo: () => historyCanRedo(historyRef.current),
        focus: () => {
          inputHandleRef.current?.focus();
        },
        getPlainText: () => bufferRef.current.plain,
      }));

      primitives.useDevFontAssertion(tokens);
      const renderSegments = computeRenderSegments(
        buffer.document.plain,
        buffer.document.bold,
        buffer.document.italic,
        props.decorations ?? [],
      );
      const { Surface, Overlay, Input, DevFontProbe } = primitives;
      return (
        <Surface tokens={tokens} fillContainer={props.fillContainer === true}>
          {isDevBuild() && DevFontProbe ? <DevFontProbe tokens={tokens} /> : null}
          <Overlay
            plain={buffer.document.plain}
            segments={renderSegments}
            tokens={tokens}
            scrollOffsetY={scrollOffsetY}
            fillContainer={props.fillContainer === true}
          />
          <Input
            plain={buffer.document.plain}
            selection={selection}
            tokens={tokens}
            onTextChange={handleTextChange}
            onSelectionChange={handleSelectionChange}
            onScroll={handleScroll}
            placeholder={props.placeholder}
            fillContainer={props.fillContainer === true}
            inputRef={inputHandleRef}
            editable={props.editable}
            testID={props.testID}
            accessibilityLabel={props.accessibilityLabel}
            onFocus={props.onFocus}
            onBlur={props.onBlur}
          />
        </Surface>
      );
    },
  );
  return MarkdownWysiwygImpl;
}

export type SurfaceProps = {
  tokens: EditorStyleTokens;
  children: ReactNode;
  /** Stretch the surface to fill the host container (host-fill editors). */
  fillContainer: boolean;
};
