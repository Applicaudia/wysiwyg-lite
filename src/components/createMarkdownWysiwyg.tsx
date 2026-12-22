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
      if (props.reloadKey !== previousReloadKeyRef.current) {
        historyRef.current = createEditorHistory();
        const loaded = loadDocument(props.value);
        setBuffer({ document: loaded.document, emitted: loaded.markdown });
        setSelection(loaded.document.selection);
      }
      previousReloadKeyRef.current = props.reloadKey;
      if (props.value !== previousValueRef.current && props.value !== buffer.emitted) {
        historyRef.current = createEditorHistory();
        const loaded = loadDocument(props.value);
        setBuffer({ document: loaded.document, emitted: loaded.markdown });
        setSelection(loaded.document.selection);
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
        recordSnapshot(historyRef.current, buffer.document);
        setBuffer({ document: change.document, emitted: change.markdown });
        setSelection(change.document.selection);
        props.onChangeMarkdown(change.markdown);
        props.onSelectionChange?.(change.document.selection);
      };

      const handleTextChange = (text: string): void => {
        commit(applyTextReplacement(buffer.document, text));
      };

      const handleSelectionChange = (next: SelectionRange): void => {
        const clamped = clampRange(next, buffer.document.plain.length);
        const selectionChanged = clamped.start !== selection.start || clamped.end !== selection.end;
        if (selectionChanged) {
          setSelection(clamped);
          props.onSelectionChange?.(clamped);
        }
      };

      const restore = (snapshot: EditorSnapshot): void => {
        const document: EditorDocument = { ...snapshot };
        const markdown = emitDocument(document);
        setBuffer({ document, emitted: markdown });
        setSelection(document.selection);
        props.onChangeMarkdown(markdown);
      };

      // Commands always operate on the document with the LIVE selection merged
      // in (buffer.document.selection is only refreshed on load/reload/toggle).
      const liveDocument = { ...buffer.document, selection };
      useImperativeHandle(ref, () => ({
        getSelection: () => selection,
        setSelection: (target: SelectionRange) => {
          const clamped = clampRange(target, buffer.document.plain.length);
          setSelection(clamped);
          props.onSelectionChange?.(clamped);
        },
        insertText: (text: string, range?: SelectionRange) => {
          commit(applyInsertion(liveDocument, text, range));
        },
        toggleBold: () => {
          commit(applyToggleFormat(liveDocument, 'bold'));
        },
        toggleItalic: () => {
          commit(applyToggleFormat(liveDocument, 'italic'));
        },
        getFormatsAt: (offset: number) => getFormatsAt(buffer.document, offset),
        undo: () => {
          const restored = historyUndo(historyRef.current, buffer.document);
          if (restored !== null) {
            restore(restored);
          }
        },
        redo: () => {
          const restored = historyRedo(historyRef.current, buffer.document);
          if (restored !== null) {
            restore(restored);
          }
        },
        canUndo: () => historyCanUndo(historyRef.current),
        canRedo: () => historyCanRedo(historyRef.current),
        focus: () => {
          inputHandleRef.current?.focus();
        },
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
