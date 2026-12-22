/**
 * Curated public API. No deep-import surface: everything a consumer needs is
 * exported here. The converter + index map are public because consumers scan
 * the EMITTED markdown (tag pipelines, extraction) and map span offsets back
 * to plain-buffer offsets for display.
 */

export { MarkdownWysiwyg } from './platform';
export type { MarkdownWysiwygCommands, MarkdownWysiwygProps } from './components/types';

export type { EditorStyleTokens } from './tokens';
export { DEFAULT_ACCENT_COLOR, DEFAULT_FONT_FAMILY } from './tokens';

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
