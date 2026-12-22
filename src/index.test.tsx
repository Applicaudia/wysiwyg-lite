/**
 * Public API smoke test: the curated barrel resolves and the component renders
 * through it (pins the single public import surface).
 */

import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import {
  DEFAULT_FONT_FAMILY,
  MarkdownWysiwyg,
  markdownIndexToPlainIndex,
  markdownToPlainRanges,
  plainRangesToMarkdown,
} from './index';

describe('public barrel', () => {
  it('exposes the component and converter through the package root', () => {
    expect(MarkdownWysiwyg).toBeDefined();
    expect(typeof markdownToPlainRanges).toBe('function');
    expect(typeof plainRangesToMarkdown).toBe('function');
    expect(typeof markdownIndexToPlainIndex).toBe('function');
    expect(DEFAULT_FONT_FAMILY).toBe('monospace');
  });

  it('renders a working editor created via the public entry', () => {
    render(
      <MarkdownWysiwyg value="a **b** c" onChangeMarkdown={() => undefined} ref={createRef()} />,
    );
    expect(screen.getByRole('textbox')).toHaveProperty('value', 'a b c');
  });

  it('round-trips through the public converter', () => {
    const parsed = markdownToPlainRanges('a **b** c');
    expect(parsed.plain).toBe('a b c');
    expect(plainRangesToMarkdown(parsed.plain, parsed.bold, parsed.italic)).toBe('a **b** c');
    expect(markdownIndexToPlainIndex(parsed, 3)).toBe(2);
  });
});
