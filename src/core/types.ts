/**
 * Shared document model types. Offsets are PLAIN-BUFFER UTF-16 indices
 * everywhere; markdown currency exists only outside the component.
 */

/** Half-open range [start, end) in plain-buffer UTF-16 indices. */
export interface StyleRange {
  start: number;
  end: number;
}

/** Selection as a half-open range; start === end is a collapsed caret. */
export interface SelectionRange {
  start: number;
  end: number;
}

/** The supported format vocabulary is fixed: bold, italic. Extending it is an owner-level decision. */
export const FORMAT_STYLES = ['bold', 'italic'] as const;
export type FormatStyle = (typeof FORMAT_STYLES)[number];

/** Editing buffer: what the user sees and edits (plain text + style ranges). */
export interface EditorBuffer {
  plain: string;
  bold: StyleRange[];
  italic: StyleRange[];
}

/** A styled run segment covering [start, end) of the plain buffer. */
export interface StyledSegment extends StyleRange {
  bold: boolean;
  italic: boolean;
}

/** Consumer-supplied overlay decoration (e.g. a tag underline), plain-buffer currency. */
export interface DecorationRange extends StyleRange {
  /** Color for the decoration mark; undefined = platform-neutral underline. */
  color?: string | undefined;
}

/** A segment plus its composed decorations, ready for a platform overlay renderer. */
export interface RenderSegment extends StyledSegment {
  decorations: DecorationRange[];
}
