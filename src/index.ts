/**
 * Curated public API. No deep-import surface: everything a consumer needs is
 * exported here. The converter + index map are public because consumers scan
 * the EMITTED markdown (tag pipelines, extraction) and map span offsets back
 * to plain-buffer offsets for display.
 *
 * The platform entries (platform.ts / platform.native.tsx) carry the SAME
 * surface with the platform component bound; this root re-exports the web
 * entry so TypeScript types resolve from the package root.
 */
export * from './platform';
