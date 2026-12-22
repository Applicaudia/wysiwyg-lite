/**
 * Public component contract (LoopCloser M3 normative spec): controlled
 * markdown in/out, plain-buffer offsets, imperative commands via ref.
 */

import type { DecorationRange, SelectionRange } from '../core/types';
import type { EditorStyleTokens } from '../tokens';

export interface MarkdownWysiwygProps {
  /** Markdown in. Triggers a buffer reload ONLY when it differs from the last emitted markdown. */
  value: string;
  /** Fires once per buffer mutation (and once on load when canonicalization changed the bytes). */
  onChangeMarkdown: (markdown: string) => void;
  /** Fixed-width font family; default is the generic monospace stack. */
  fontFamily?: string | undefined;
  /** Style tokens (docs/STYLE.md); the fallback theme is deliberately neutral. */
  styles?: EditorStyleTokens | undefined;
  /** Live selection readback in plain-buffer offsets, kept current by the component. */
  selectionRef?: { current: SelectionRange | null } | undefined;
  /**
   * Selection readback callback (plain-buffer offsets): fires on platform
   * selection changes AND on command-driven selection moves, so reactive
   * consumers (highlight state, caret-adjacent UI) stay current without
   * polling the ref.
   */
  onSelectionChange?: ((selection: SelectionRange) => void) | undefined;
  /** Extra overlay decorations (e.g. tag underlines), plain-buffer currency. */
  decorations?: DecorationRange[] | undefined;
  /** Placeholder shown while the buffer is empty. */
  placeholder?: string | undefined;
  /**
   * Bump to force a buffer rebuild from the CURRENT value (echo-guard
   * restoration: the parent dropped a platform echo and needs the visible
   * buffer back at the authoritative value without a value change). Rebuilds
   * synchronously during render and resets history, like a value reload.
   */
  reloadKey?: number | undefined;
  /**
   * Stretch to fill the host container (editor surfaces that own the remaining
   * screen space). Default false: the surface sizes to its content.
   */
  fillContainer?: boolean | undefined;
  editable?: boolean | undefined;
  testID?: string | undefined;
  accessibilityLabel?: string | undefined;
  /** Platform focus events from the input (caret-adjacent UI suppression). */
  onFocus?: (() => void) | undefined;
  onBlur?: (() => void) | undefined;
}

/** Imperative command surface (formatting, caret, insertion, history, focus). */
export interface MarkdownWysiwygCommands {
  getSelection(): SelectionRange;
  setSelection(selection: SelectionRange): void;
  /** Inserts plain text at the caret (or the given range); clipboard formatting is ignored by design. */
  insertText(text: string, range?: SelectionRange): void;
  toggleBold(): void;
  toggleItalic(): void;
  getFormatsAt(offset: number): { bold: boolean; italic: boolean };
  undo(): void;
  redo(): void;
  canUndo(): boolean;
  canRedo(): boolean;
  /** Focuses the platform input (focus restore after toolbar/sheet focus steals). */
  focus(): void;
  /**
   * The component's ACTUAL plain buffer. Consumers must read plain text from
   * here, never by re-parsing emitted markdown: text typed or pasted into the
   * buffer can contain characters the converter would interpret as markup
   * (a typed "# " heading line) that the emitter passes through verbatim, so
   * a parse of the emitted markdown diverges from the buffer.
   */
  getPlainText(): string;
}
