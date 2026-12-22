/**
 * Native mirror: binds the React Native input primitive (transparent-ink
 * TextInput) and the styled overlay Text to the shared shell. Thin only: no
 * orchestration lives here (docs/guidelines-typescript.md section 6).
 */

import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { Text, TextInput, View } from 'react-native';
import type { TextStyle } from 'react-native';
import type { SelectionRange } from '../core/types';
import { createMarkdownWysiwyg } from '../components/createMarkdownWysiwyg';
import type { SurfaceProps } from '../components/createMarkdownWysiwyg';
import type { InputPrimitiveProps, OverlayPrimitiveProps } from '../components/primitives';
import { isDevBuild } from '../core/devMode';
import { DEFAULT_ACCENT_COLOR, DEFAULT_FONT_FAMILY } from '../core/tokens';
import type { EditorStyleTokens } from '../tokens';

/** Probe strings for the dev fixed-width assertion (STYLE.md section 2). */
const PROBE_CELL_GLYPHS = 'M'.repeat(100);
const MONO_PROBE_WIDE = 'W'.repeat(10);
const MONO_PROBE_NARROW = 'i'.repeat(10);
/** Cell-width comparison tolerance in px (device pixel rounding). */
const WIDTH_TOLERANCE_PX = 0.5;

function NativeSurface({ tokens, children, fillContainer }: SurfaceProps): ReactElement {
  return (
    <View
      style={{
        position: 'relative',
        backgroundColor: tokens.surfaceBackgroundColor ?? 'transparent',
        ...(fillContainer ? { flex: 1 } : {}),
      }}
    >
      {children}
    </View>
  );
}

function NativeOverlay({
  plain,
  segments,
  tokens,
  scrollOffsetY,
}: OverlayPrimitiveProps): ReactElement {
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        // Scroll sync: the overlay paints the full buffer above the input, so
        // it translates against the input's scroll to stay glyph-aligned.
        transform: [{ translateY: -scrollOffsetY }],
      }}
    >
      <Text
        style={{
          fontFamily: tokens.fontFamily ?? DEFAULT_FONT_FAMILY,
          fontSize: tokens.fontSize,
          lineHeight: tokens.lineHeight,
          color: tokens.textColor,
        }}
      >
        {segments.map((segment) => {
          const decoration = segment.decorations[0];
          const segmentStyle: TextStyle = {
            fontWeight: segment.bold ? '700' : '400',
            fontStyle: segment.italic ? 'italic' : 'normal',
            textDecorationLine: decoration !== undefined ? 'underline' : 'none',
            textDecorationColor: decoration?.color,
          };
          return (
            <Text key={`${segment.start}-${segment.end}`} style={segmentStyle}>
              {plain.slice(segment.start, segment.end)}
            </Text>
          );
        })}
      </Text>
    </View>
  );
}

function NativeInput({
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
  // Controlled selection is DEFERRED and CLAMPED (Fabric Android crash fix):
  // applying a selection whose offsets exceed the native Spannable's length
  // kills the process (setSelection OOB), and on first mount / buffer reloads
  // the shell's selection state can lead the text the native side holds.
  // After the text commits, the effect applies the clamped selection once; an
  // undefined selection prop leaves the platform caret untouched (stock
  // behavior), exactly like a plain controlled TextInput.
  const [appliedSelection, setAppliedSelection] = useState<SelectionRange | null>(null);
  useEffect(() => {
    const clamped = {
      start: Math.max(0, Math.min(selection.start, plain.length)),
      end: Math.max(0, Math.min(selection.end, plain.length)),
    };
    const unchanged =
      appliedSelection !== null &&
      appliedSelection.start === clamped.start &&
      appliedSelection.end === clamped.end;
    if (!unchanged) {
      setAppliedSelection(clamped);
    }
  }, [selection, plain.length, appliedSelection]);
  return (
    <TextInput
      ref={(instance) => {
        // TextInput.focus() satisfies the shell's focus-handle contract.
        inputRef.current = instance;
      }}
      value={plain}
      multiline
      onChangeText={onTextChange}
      onSelectionChange={(event) =>
        onSelectionChange({
          start: event.nativeEvent.selection.start,
          end: event.nativeEvent.selection.end,
        })
      }
      onScroll={(event) => onScroll(event.nativeEvent.contentOffset.y)}
      selection={appliedSelection ?? undefined}
      selectionColor={tokens.accentColor ?? DEFAULT_ACCENT_COLOR}
      placeholder={placeholder}
      placeholderTextColor={tokens.placeholderColor}
      editable={editable}
      onFocus={onFocus}
      onBlur={onBlur}
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      // The overlay paints the ink; the input text stays invisible so glyphs
      // are never double-painted. selectionColor keeps the caret visible.
      style={{
        color: 'transparent',
        fontFamily: tokens.fontFamily ?? DEFAULT_FONT_FAMILY,
        fontSize: tokens.fontSize,
        lineHeight: tokens.lineHeight,
        padding: 0,
        textAlignVertical: 'top',
        ...(fillContainer ? { flex: 1 } : {}),
      }}
    />
  );
}

interface ProbeMeasurements {
  regularCellWidth: number | null;
  boldCellWidth: number | null;
  wideRunWidth: number | null;
  narrowRunWidth: number | null;
}

/**
 * Dev-only fixed-width probe: renders invisible Text fixtures and compares
 * measured widths. Warns when the configured family is a proportional
 * fallback (by-name mono fonts are NOT installed on some Android versions)
 * or when bold cells differ from regular cells.
 */
function NativeDevFontProbe({ tokens }: { tokens: EditorStyleTokens }): ReactElement | null {
  const [measurements, setMeasurements] = useState<ProbeMeasurements>({
    regularCellWidth: null,
    boldCellWidth: null,
    wideRunWidth: null,
    narrowRunWidth: null,
  });
  const fontFamily = tokens.fontFamily ?? DEFAULT_FONT_FAMILY;
  const baseStyle: TextStyle = {
    fontFamily,
    fontSize: tokens.fontSize,
    position: 'absolute',
    opacity: 0,
  };
  useEffect(() => {
    if (!isDevBuild()) {
      return;
    }
    const { regularCellWidth, boldCellWidth, wideRunWidth, narrowRunWidth } = measurements;
    if (
      regularCellWidth === null ||
      boldCellWidth === null ||
      wideRunWidth === null ||
      narrowRunWidth === null
    ) {
      return;
    }
    if (Math.abs(wideRunWidth - narrowRunWidth) > WIDTH_TOLERANCE_PX) {
      console.warn(
        `[wysiwyg-lite] "${fontFamily}" is not a fixed-width font on this device (proportional fallback); overlay alignment will drift.`,
      );
    } else if (Math.abs(boldCellWidth - regularCellWidth) > WIDTH_TOLERANCE_PX) {
      console.warn(
        `[wysiwyg-lite] bold cell width differs from regular cell width for "${fontFamily}"; styled runs will drift.`,
      );
    }
  }, [measurements, fontFamily]);
  const record =
    (key: keyof ProbeMeasurements) => (event: { nativeEvent: { layout: { width: number } } }) => {
      const width = event.nativeEvent.layout.width;
      setMeasurements((previous) =>
        previous[key] === width ? previous : { ...previous, [key]: width },
      );
    };
  return (
    <View pointerEvents="none" style={{ position: 'absolute', opacity: 0 }}>
      <Text style={baseStyle} onLayout={record('regularCellWidth')}>
        {PROBE_CELL_GLYPHS}
      </Text>
      <Text style={[baseStyle, { fontWeight: '700' }]} onLayout={record('boldCellWidth')}>
        {PROBE_CELL_GLYPHS}
      </Text>
      <Text style={baseStyle} onLayout={record('wideRunWidth')}>
        {MONO_PROBE_WIDE}
      </Text>
      <Text style={baseStyle} onLayout={record('narrowRunWidth')}>
        {MONO_PROBE_NARROW}
      </Text>
    </View>
  );
}

function useDevFontAssertion(): void {
  // The native check runs in NativeDevFontProbe (needs rendered fixtures);
  // the shell-level hook has nothing to do here.
}

export const MarkdownWysiwygNative = createMarkdownWysiwyg({
  Surface: NativeSurface,
  Overlay: NativeOverlay,
  Input: NativeInput,
  useDevFontAssertion,
  DevFontProbe: NativeDevFontProbe,
});
