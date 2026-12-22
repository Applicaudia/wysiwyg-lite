/**
 * Web mirror: binds the DOM input primitive (transparent-ink textarea) and
 * the styled overlay div to the shared shell. Thin only: no orchestration
 * lives here (docs/guidelines-typescript.md section 6).
 */

import { useEffect, useRef } from 'react';
import type { CSSProperties, ReactElement } from 'react';
import { createMarkdownWysiwyg } from '../components/createMarkdownWysiwyg';
import type { SurfaceProps } from '../components/createMarkdownWysiwyg';
import type { InputPrimitiveProps, OverlayPrimitiveProps } from '../components/primitives';
import { isDevBuild } from '../core/devMode';
import { DEFAULT_ACCENT_COLOR, DEFAULT_FONT_FAMILY } from '../core/tokens';
import type { EditorStyleTokens } from '../tokens';

/** Probe glyph count for cell-width measurement ('M' x N / N = one cell). */
const PROBE_CELL_GLYPHS = 'M'.repeat(100);
/** Distinguish real monospace from proportional fallback: same length, different width. */
const MONO_PROBE_WIDE = 'W'.repeat(10);
const MONO_PROBE_NARROW = 'i'.repeat(10);
/** Cell-width comparison tolerance in px (sub-pixel rounding). */
const WIDTH_TOLERANCE_PX = 0.01;
/** Font size used only for the dev probe measurement, in px. */
const PROBE_FONT_SIZE_PX = 16;

function caretFallbackColor(tokens: EditorStyleTokens): string {
  return tokens.accentColor ?? tokens.textColor ?? DEFAULT_ACCENT_COLOR;
}

function textFontSize(tokens: EditorStyleTokens): number | undefined {
  return tokens.fontSize;
}

function lineHeightStyle(tokens: EditorStyleTokens): string | number | undefined {
  return tokens.lineHeight;
}

function WebSurface({ tokens, children, fillContainer }: SurfaceProps): ReactElement {
  return (
    <div
      style={{
        position: 'relative',
        backgroundColor: tokens.surfaceBackgroundColor ?? 'transparent',
        ...(fillContainer ? { height: '100%', display: 'flex', flexDirection: 'column' } : {}),
      }}
    >
      {children}
    </div>
  );
}

function WebOverlay({
  plain,
  segments,
  tokens,
  scrollOffsetY,
}: OverlayPrimitiveProps): ReactElement {
  const overlayStyle: CSSProperties = {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'break-word',
    wordBreak: 'normal',
    pointerEvents: 'none',
    fontFamily: tokens.fontFamily ?? DEFAULT_FONT_FAMILY,
    fontSize: textFontSize(tokens),
    lineHeight: lineHeightStyle(tokens),
    color: tokens.textColor ?? 'inherit',
    margin: 0,
    padding: 0,
    // Scroll sync: the overlay paints the full buffer above the input, so it
    // translates against the input's scroll to stay glyph-aligned.
    transform: scrollOffsetY === 0 ? undefined : `translateY(-${scrollOffsetY}px)`,
  };
  return (
    <div aria-hidden style={overlayStyle}>
      {segments.map((segment) => {
        const decoration = segment.decorations[0];
        const segmentStyle: CSSProperties = {
          fontWeight: segment.bold ? 700 : 400,
          fontStyle: segment.italic ? 'italic' : 'normal',
          textDecorationLine: decoration !== undefined ? 'underline' : 'none',
          textDecorationColor: decoration?.color,
        };
        return (
          <span key={`${segment.start}-${segment.end}`} style={segmentStyle}>
            {plain.slice(segment.start, segment.end)}
          </span>
        );
      })}
    </div>
  );
}

function WebInput({
  plain,
  selection,
  tokens,
  onTextChange,
  onSelectionChange,
  onScroll,
  placeholder,
  fillContainer,
  inputRef,
  editable = true,
  testID,
  accessibilityLabel,
  onFocus,
  onBlur,
}: InputPrimitiveProps): ReactElement {
  const elementRef = useRef<HTMLTextAreaElement | null>(null);
  // The shell's focus() command routes through this handle.
  useEffect(() => {
    inputRef.current = elementRef.current;
    return () => {
      inputRef.current = null;
    };
  }, [inputRef]);
  // Controlled selection: sync only when the platform's own selection differs,
  // so the round trip input -> shell -> prop never fights the caret.
  useEffect(() => {
    const element = elementRef.current;
    if (element === null) {
      return;
    }
    const platformSelection = {
      start: element.selectionStart ?? 0,
      end: element.selectionEnd ?? 0,
    };
    if (platformSelection.start !== selection.start || platformSelection.end !== selection.end) {
      element.setSelectionRange(selection.start, selection.end);
    }
  }, [selection]);
  return (
    <textarea
      ref={elementRef}
      data-testid={testID}
      aria-label={accessibilityLabel}
      value={plain}
      disabled={!editable}
      spellCheck={false}
      wrap="soft"
      placeholder={placeholder}
      onChange={(event) => onTextChange(event.currentTarget.value)}
      onFocus={onFocus}
      onBlur={onBlur}
      onSelect={() => {
        const element = elementRef.current;
        if (element === null) {
          return;
        }
        onSelectionChange({ start: element.selectionStart ?? 0, end: element.selectionEnd ?? 0 });
      }}
      onScroll={(event) => onScroll(event.currentTarget.scrollTop)}
      style={{
        display: 'block',
        width: '100%',
        boxSizing: 'border-box',
        background: 'transparent',
        ...(fillContainer ? { flex: 1, minHeight: 0 } : {}),
        // The overlay paints the ink; the input must stay invisible so glyphs
        // are never double-painted. Caret and selection colors stay visible.
        color: 'transparent',
        caretColor: caretFallbackColor(tokens),
        fontFamily: tokens.fontFamily ?? DEFAULT_FONT_FAMILY,
        fontSize: textFontSize(tokens),
        lineHeight: lineHeightStyle(tokens),
        border: 'none',
        outline: 'none',
        resize: 'none',
        margin: 0,
        padding: 0,
        whiteSpace: 'pre-wrap',
      }}
    />
  );
}

interface FontProbeResult {
  boldEqualsRegular: boolean;
  isMonospace: boolean;
}

function measureFontMetrics(fontFamily: string | undefined): FontProbeResult | undefined {
  let context: CanvasRenderingContext2D | null;
  try {
    context = document.createElement('canvas').getContext('2d');
  } catch {
    // Environments without canvas support (jsdom, hardened browsers): skip.
    return undefined;
  }
  if (context === null) {
    return undefined;
  }
  const family = fontFamily ?? DEFAULT_FONT_FAMILY;
  const cellWidth = (weight: string): number => {
    context.font = `${weight} ${PROBE_FONT_SIZE_PX}px ${family}`;
    return context.measureText(PROBE_CELL_GLYPHS).width / 100;
  };
  const regularCellWidth = cellWidth('');
  const boldCellWidth = cellWidth('bold');
  context.font = `normal ${PROBE_FONT_SIZE_PX}px ${family}`;
  const wideRunWidth = context.measureText(MONO_PROBE_WIDE).width;
  const narrowRunWidth = context.measureText(MONO_PROBE_NARROW).width;
  return {
    boldEqualsRegular: Math.abs(boldCellWidth - regularCellWidth) < WIDTH_TOLERANCE_PX,
    isMonospace: wideRunWidth === narrowRunWidth,
  };
}

function useDevFontAssertion(tokens: EditorStyleTokens): void {
  const fontFamily = tokens.fontFamily;
  useEffect(() => {
    if (!isDevBuild()) {
      return;
    }
    const metrics = measureFontMetrics(fontFamily);
    if (metrics === undefined) {
      return;
    }
    // Overlay alignment silently depends on column position == buffer offset;
    // warn in dev when the font breaks that invariant (STYLE.md section 2).
    if (!metrics.isMonospace) {
      console.warn(
        `[wysiwyg-lite] "${fontFamily ?? DEFAULT_FONT_FAMILY}" is not a fixed-width font on this platform (proportional fallback); overlay alignment will drift.`,
      );
    } else if (!metrics.boldEqualsRegular) {
      console.warn(
        `[wysiwyg-lite] bold cell width differs from regular cell width for "${fontFamily ?? DEFAULT_FONT_FAMILY}"; styled runs will drift.`,
      );
    }
  }, [fontFamily]);
}

export const MarkdownWysiwygWeb = createMarkdownWysiwyg({
  Surface: WebSurface,
  Overlay: WebOverlay,
  Input: WebInput,
  useDevFontAssertion,
  DevFontProbe: undefined,
});
