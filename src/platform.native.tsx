// React Native platform entry (Metro resolves this via the react-native
// exports condition / the .native extension). The FULL curated surface
// (component + converter + tokens + types) ships from every platform entry,
// so named imports resolve under any condition map.
export { MarkdownWysiwygNative as MarkdownWysiwyg } from './native/MarkdownWysiwygNative';

export * from './platformSurface';
