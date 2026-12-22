/**
 * The minimal platform-bindings struct the shared shell renders through
 * (docs/guidelines-typescript.md section 6): mirrors bind platform input and
 * overlay primitives; ALL orchestration lives in the shell and core.
 */

import type { ReactElement } from 'react';
import type { EditorStyleTokens } from '../tokens';
import type { RenderSegment, SelectionRange } from '../core/types';
import type { SurfaceProps } from './createMarkdownWysiwyg';

/** The focus handle the shell keeps so the focus() command reaches the platform input. */
export interface InputFocusHandle {
  focus(): void;
}

export interface InputPrimitiveProps {
  plain: string;
  /** Controlled selection; the primitive syncs it when it differs from its own. */
  selection: SelectionRange;
  tokens: EditorStyleTokens;
  onTextChange: (text: string) => void;
  onSelectionChange: (selection: SelectionRange) => void;
  /**
   * Vertical scroll readback from the platform input (px). The overlay paints
   * the FULL buffer above the input, so it must translate against the input's
   * scroll position to stay glyph-aligned.
   */
  onScroll: (scrollOffsetY: number) => void;
  /** Placeholder shown while the buffer is empty; undefined = none. */
  placeholder?: string | undefined;
  /** Stretch the input to fill the surface (host-fill editors). */
  fillContainer: boolean;
  /** Assigned by the primitive so the shell's focus() command reaches the input. */
  inputRef: { current: InputFocusHandle | null };
  editable?: boolean | undefined;
  testID?: string | undefined;
  accessibilityLabel?: string | undefined;
  onFocus: (() => void) | undefined;
  onBlur: (() => void) | undefined;
}

export interface OverlayPrimitiveProps {
  plain: string;
  segments: RenderSegment[];
  tokens: EditorStyleTokens;
  /** Input scroll offset (px); the overlay translates against it. */
  scrollOffsetY: number;
  /** Stretch to fill the surface (host-fill editors). */
  fillContainer: boolean;
}

/**
 * The minimal platform-bindings struct the shared shell renders through
 * (docs/guidelines-typescript.md section 6): mirrors bind platform input,
 * overlay and surface primitives; ALL orchestration lives in the shell and
 * core. `Surface` is the position-relative container the overlay composes
 * against; `DevFontProbe` renders the dev-only fixed-width measurement
 * fixture (web does its checking inside the hook and renders nothing).
 */
export interface WysiwygPrimitives {
  Surface: (props: SurfaceProps) => ReactElement;
  Input: (props: InputPrimitiveProps) => ReactElement;
  Overlay: (props: OverlayPrimitiveProps) => ReactElement;
  useDevFontAssertion: (tokens: EditorStyleTokens) => void;
  DevFontProbe?: ((props: { tokens: EditorStyleTokens }) => ReactElement | null) | undefined;
}
