// React Native platform entry (Metro resolves this via the react-native
// exports condition / the .native extension). The FULL curated surface
// (component + converter + tokens + types) ships from every platform entry,
// so named imports resolve under any condition map.
export { MarkdownWysiwygNative as MarkdownWysiwyg } from './native/MarkdownWysiwygNative';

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
