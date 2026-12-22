// Web platform entry. Metro resolves platform.native.tsx on React Native;
// web bundlers take this file. Consumers import from the package root only.
// The FULL curated surface (component + converter + tokens + types) ships
// from every platform entry, so named imports resolve under any condition
// map (a consumer glue may import converter functions from the root; they
// must exist on every platform).
export { MarkdownWysiwygWeb as MarkdownWysiwyg } from './web/MarkdownWysiwygWeb';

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
