/**
 * Shared curated platform surface: converter + tokens + types, identical from
 * BOTH platform entries (platform.ts / platform.native.tsx), which add only
 * the platform component binding. Keeping the non-component exports in one
 * module is the thin-mirror rule for the entries: named imports resolve under
 * any condition map because every entry ships this full surface.
 */

export {
  markdownIndexToPlainIndex,
  markdownToPlainRanges,
  plainIndexToMarkdownIndex,
  plainRangesToMarkdown,
} from './core/markdown';
export type { MarkdownParseResult } from './core/markdown';

export type {
  DecorationRange,
  EditorBuffer,
  FormatStyle,
  RenderSegment,
  SelectionRange,
  StyleRange,
  StyledSegment,
} from './core/types';
export { FORMAT_STYLES } from './core/types';

export { DEFAULT_ACCENT_COLOR, DEFAULT_FONT_FAMILY } from './core/tokens';
export type { EditorStyleTokens } from './tokens';

export type { MarkdownWysiwygCommands, MarkdownWysiwygProps } from './components/types';
