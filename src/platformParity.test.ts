/**
 * Barrel parity: both platform entries expose the identical curated surface
 * (only the component binding differs). The react-native mock stands in for
 * the native SDK, which has no jsdom runner; type-only re-exports need no
 * runtime assertion because both entries share `export * from
 * './platformSurface'` by construction.
 */

jest.mock('react-native', () => ({
  Text: () => null,
  TextInput: () => null,
  View: () => null,
}));

import * as nativeEntry from './platform.native';
import * as webEntry from './platform';

const exportKeys = (entry: Record<string, unknown>): string[] => Object.keys(entry).sort();

describe('platform entry parity', () => {
  it('exposes identical export keys from both platform entries', () => {
    expect(exportKeys(nativeEntry)).toEqual(exportKeys(webEntry));
    expect(exportKeys(webEntry)).toEqual([
      'DEFAULT_ACCENT_COLOR',
      'DEFAULT_FONT_FAMILY',
      'FORMAT_STYLES',
      'MarkdownWysiwyg',
      'markdownIndexToPlainIndex',
      'markdownToPlainRanges',
      'plainIndexToMarkdownIndex',
      'plainRangesToMarkdown',
    ]);
  });

  it('binds a DIFFERENT platform component per entry', () => {
    expect(nativeEntry.MarkdownWysiwyg).not.toBe(webEntry.MarkdownWysiwyg);
  });
});
