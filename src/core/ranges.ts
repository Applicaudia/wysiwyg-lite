/**
 * Range math: clamping, normalization, diff-and-adjust for text events, and
 * segmentation for the styled overlay. All offsets are plain-buffer UTF-16
 * indices. Same-style ranges never overlap after normalization (a single
 * format state per span); overlapping ranges across styles are supported
 * (italic inside bold).
 */

import { checks } from './contracts';
import type { DecorationRange, RenderSegment, StyleRange, StyledSegment } from './types';

/** Clamps both edges of a range into [0, textLength], preserving order. */
export function clampRange(range: StyleRange, textLength: number): StyleRange {
  const clampedStart = Math.min(Math.max(range.start, 0), textLength);
  const clampedEnd = Math.min(Math.max(range.end, clampedStart), textLength);
  return { start: clampedStart, end: clampedEnd };
}

/**
 * Normalizes a same-style range list: drops empty ranges, clamps to
 * textLength, sorts, and MERGES OVERLAPPING ranges (adjacent-but-disjoint
 * ranges stay separate so emission shape is preserved).
 */
export function normalizeRanges(ranges: StyleRange[], textLength: number): StyleRange[] {
  const nonEmpty = ranges
    .map((range) => clampRange(range, textLength))
    .filter((range) => range.end > range.start)
    .sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: StyleRange[] = [];
  for (const range of nonEmpty) {
    const previous = merged[merged.length - 1];
    const overlapsPrevious = previous !== undefined && range.start < previous.end;
    if (overlapsPrevious && previous !== undefined) {
      previous.end = Math.max(previous.end, range.end);
    } else {
      merged.push({ start: range.start, end: range.end });
    }
  }
  return merged;
}

/** True when [start, end) is fully covered by the range. */
export function rangeCovers(range: StyleRange, start: number, end: number): boolean {
  return range.start <= start && range.end >= end;
}

/**
 * Removes [start, end) from a same-style range list: covered spans are cut
 * out; partial overlaps split the covering range around the removed span.
 */
export function removeSpanFromRanges(
  ranges: StyleRange[],
  start: number,
  end: number,
): StyleRange[] {
  const out: StyleRange[] = [];
  for (const range of ranges) {
    if (range.end <= start || range.start >= end) {
      out.push(range);
      continue;
    }
    if (range.start < start) {
      out.push({ start: range.start, end: start });
    }
    if (range.end > end) {
      out.push({ start: end, end: range.end });
    }
  }
  return out;
}

/**
 * Diff-and-adjust (the spike-proven reconciliation rule): computes the common
 * prefix/suffix of oldText and newText to find the single replacement span,
 * then maps each range edge into the new text. Edges inside the replaced span
 * collapse to the splice point; edges after it shift by the length delta.
 */
export function adjustRangesForReplacement(
  oldText: string,
  newText: string,
  ranges: StyleRange[],
): StyleRange[] {
  let prefixLen = 0;
  const minPrefixLen = Math.min(oldText.length, newText.length);
  while (prefixLen < minPrefixLen && oldText[prefixLen] === newText[prefixLen]) {
    prefixLen++;
  }
  let suffixOld = oldText.length;
  let suffixNew = newText.length;
  while (
    suffixOld > prefixLen &&
    suffixNew > prefixLen &&
    oldText[suffixOld - 1] === newText[suffixNew - 1]
  ) {
    suffixOld--;
    suffixNew--;
  }
  const replacedLenOld = suffixOld - prefixLen;
  const replacedLenNew = suffixNew - prefixLen;
  const lengthDelta = replacedLenNew - replacedLenOld;

  const adjusted = ranges.map((range) => ({
    start: mapEdgeIntoNewText(range.start, prefixLen, suffixOld, lengthDelta),
    end: mapEdgeIntoNewText(range.end, prefixLen, suffixOld, lengthDelta),
  }));
  return normalizeRanges(adjusted, newText.length);
}

function mapEdgeIntoNewText(
  edge: number,
  prefixLen: number,
  suffixOld: number,
  lengthDelta: number,
): number {
  if (edge <= prefixLen) {
    return edge;
  }
  if (edge >= suffixOld) {
    return edge + lengthDelta;
  }
  // Edge inside the replaced span: collapse to the splice point.
  return prefixLen;
}

function collectBoundaryPoints(ranges: StyleRange[], points: Set<number>): void {
  for (const range of ranges) {
    points.add(range.start);
    points.add(range.end);
  }
}

function buildStyledSegments(
  bufferText: string,
  bold: StyleRange[],
  italic: StyleRange[],
  boundaryPoints: Set<number>,
): StyledSegment[] {
  const sorted = Array.from(boundaryPoints)
    .sort((a, b) => a - b)
    .filter((point) => point >= 0 && point <= bufferText.length);
  const segments: StyledSegment[] = [];
  for (let index = 0; index < sorted.length - 1; index++) {
    const start = sorted[index];
    const end = sorted[index + 1];
    checks(start !== undefined && end !== undefined, 'boundary points are in range');
    if (end <= start) {
      continue;
    }
    segments.push({
      start,
      end,
      bold: bold.some((range) => rangeCovers(range, start, end)),
      italic: italic.some((range) => rangeCovers(range, start, end)),
    });
  }
  return segments;
}

/**
 * Splits the buffer into styled runs at every range boundary, so the overlay
 * renders exactly one element per (bold, italic) combination.
 */
export function computeStyledSegments(
  bufferText: string,
  bold: StyleRange[],
  italic: StyleRange[],
): StyledSegment[] {
  const boundaryPoints = new Set<number>([0, bufferText.length]);
  collectBoundaryPoints([...bold, ...italic], boundaryPoints);
  return buildStyledSegments(bufferText, bold, italic, boundaryPoints);
}

/**
 * Composes consumer decorations into the styled segments for one overlay
 * render pass. Decoration start/end offsets join the boundary-point set, so a
 * decoration range is split into its own segment(s) and underlines exactly
 * itself; surrounding text renders undecorated. Every boundary comes from a
 * non-empty range edge, which always changes the style or decoration makeup of
 * an adjacent segment, so no adjacent same-style merging is needed and two
 * spans underlined by different decorations never collapse into one.
 * Zero-length decorations are dropped up front (they can never paint and
 * their edges would needlessly fragment plain text). The first overlapping
 * decoration wins the color.
 */
export function computeRenderSegments(
  bufferText: string,
  bold: StyleRange[],
  italic: StyleRange[],
  decorations: DecorationRange[],
): RenderSegment[] {
  const paintableDecorations = decorations.filter(
    (decoration) => decoration.end > decoration.start,
  );
  const boundaryPoints = new Set<number>([0, bufferText.length]);
  collectBoundaryPoints([...bold, ...italic, ...paintableDecorations], boundaryPoints);
  return buildStyledSegments(bufferText, bold, italic, boundaryPoints).map((segment) => ({
    ...segment,
    decorations: paintableDecorations.filter(
      (decoration) => decoration.start < segment.end && decoration.end > segment.start,
    ),
  }));
}
