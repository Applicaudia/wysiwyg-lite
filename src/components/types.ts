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
  /** Extra overlay decorations (e.g. tag underlines), plain-buffer currency. */
  decorations?: DecorationRange[] | undefined;
  editable?: boolean | undefined;
  testID?: string | undefined;
  accessibilityLabel?: string | undefined;
}

/** Imperative command surface (formatting, caret, insertion, history). */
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
}
