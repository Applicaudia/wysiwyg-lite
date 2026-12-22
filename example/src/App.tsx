/**
 * Example consumer: exercises the PUBLIC API only. The example demonstrates
 * theming with its own tokens (docs/STYLE.md); it does not define them.
 */

import { useRef, useState } from 'react';
import { MarkdownWysiwyg } from 'wysiwyg-lite';
import type { EditorStyleTokens, MarkdownWysiwygCommands } from 'wysiwyg-lite';

const SEED =
  '## Meeting notes\n\nFollowed up on the **tooling request**.\n\nNext: draft the *rollout plan*.';

const EXAMPLE_TOKENS: EditorStyleTokens = {
  fontFamily: 'monospace',
  fontSize: 16,
  lineHeight: 24,
  textColor: '#111827',
  accentColor: '#2563eb',
  surfaceBackgroundColor: 'transparent',
};

export default function App() {
  const [markdown, setMarkdown] = useState(SEED);
  const commandsRef = useRef<MarkdownWysiwygCommands | null>(null);

  return (
    <div
      style={{ maxWidth: 720, margin: '0 auto', padding: 16, fontFamily: 'system-ui, sans-serif' }}
    >
      <h1 style={{ fontSize: 18 }}>wysiwyg-lite example</h1>
      <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
        <button type="button" onClick={() => commandsRef.current?.toggleBold()}>
          Bold
        </button>
        <button type="button" onClick={() => commandsRef.current?.toggleItalic()}>
          Italic
        </button>
        <button type="button" onClick={() => commandsRef.current?.undo()}>
          Undo
        </button>
        <button type="button" onClick={() => commandsRef.current?.redo()}>
          Redo
        </button>
      </div>
      <MarkdownWysiwyg
        ref={commandsRef}
        value={markdown}
        onChangeMarkdown={setMarkdown}
        styles={EXAMPLE_TOKENS}
        accessibilityLabel="Note editor"
        testID="example-editor"
      />
      <h2 style={{ fontSize: 14 }}>Emitted markdown</h2>
      <pre
        style={{
          background: '#f4f4f5',
          padding: 12,
          fontSize: 12,
          whiteSpace: 'pre-wrap',
          borderRadius: 8,
        }}
      >
        {markdown}
      </pre>
    </div>
  );
}
