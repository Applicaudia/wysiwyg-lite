// Web platform entry. Metro resolves platform.native.tsx on React Native;
// web bundlers take this file. Consumers import from the package root only.
// The FULL curated surface (component + converter + tokens + types) ships
// from every platform entry, so named imports resolve under any condition
// map (a consumer glue may import converter functions from the root; they
// must exist on every platform).
export { MarkdownWysiwygWeb as MarkdownWysiwyg } from './web/MarkdownWysiwygWeb';

export * from './platformSurface';
