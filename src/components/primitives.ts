/**
 * The minimal platform-bindings struct the shared shell renders through
 * (docs/guidelines-typescript.md section 6): mirrors bind platform input and
 * overlay primitives; ALL orchestration lives in the shell and core.
 */

import type { ReactElement } from 'react';
import type { EditorStyleTokens } from '../tokens';
import type { RenderSegment, SelectionRange } from '../core/types';
import type { SurfaceProps } from './createMarkdownWysiwyg';

export interface InputPrimitiveProps {
  plain: string;
  /** Controlled selection; the primitive syncs it when it differs from its own. */
  selection: SelectionRange;
  tokens: EditorStyleTokens;
  onTextChange: (text: string) => void;
  onSelectionChange: (selection: SelectionRange) => void;
  editable?: boolean | undefined;
  testID?: string | undefined;
  accessibilityLabel?: string | undefined;
}

export interface OverlayPrimitiveProps {
  plain: string;
  segments: RenderSegment[];
  tokens: EditorStyleTokens;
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
