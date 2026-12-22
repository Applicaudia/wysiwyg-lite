# wysiwyg-lite

A markdown WYSIWYG editing component for React Native and React Native Web (TypeScript, MIT).

The component takes a **markdown string in** and produces a **markdown string out**. While editing, the user never sees markup: the editing buffer is a plain-text string plus `bold[]`/`italic[]` style ranges held in component state, with a mirrored overlay painting styled runs over the same plain text. Markdown conversion fires only at the load and save boundaries. The formatting vocabulary is fixed: `**BOLD**`, `*ITALIC*`, and normal text only.

```tsx
import { MarkdownWysiwyg } from 'wysiwyg-lite';

<MarkdownWysiwyg
  value={markdown}
  onChangeMarkdown={setMarkdown}
  styles={{
    fontFamily: 'monospace',
    fontSize: 16,
    lineHeight: 24,
    textColor: '#111827',
    accentColor: '#2563eb',
  }}
/>;
```

## Why

Rich-text editor engines (document models, WebViews, offset-mapping realms) are too heavy for a notes app, and raw-markdown TextInputs show markup noise. This component gets the WYSIWYG outcome with a plain buffer and one deterministic converter (lossless round-trip, canonical-stable for malformed input; 40+ golden fixtures pin it).

## Install (git dependency)

No npm publication yet; consume straight from GitHub:

```bash
npm install github:Applicaudia/wysiwyg-lite#main
```

Because the package ships TypeScript source and is consumed by both a web bundler and Metro, wire it up like any RN + RNW git dependency:

- **Vite/webpack**: resolve `wysiwyg-lite` to its source entry; alias `react-native` to `react-native-web` (see `example/vite.config.ts` for a working config).
- **Metro**: resolves the `.native` platform file automatically; nothing to configure.
- **Jest consumers**: map `wysiwyg-lite` like any source dependency; if you dedupe react/react-native for the component, add it to your bundler `resolve.dedupe`.

## Usage

```tsx
import { MarkdownWysiwyg } from 'wysiwyg-lite';
import type { MarkdownWysiwygCommands } from 'wysiwyg-lite';

const commandsRef = useRef<MarkdownWysiwygCommands | null>(null);

<MarkdownWysiwyg
  ref={commandsRef}
  value={markdown}
  onChangeMarkdown={setMarkdown}
  fontFamily="monospace"
  decorations={[{ start: 2, end: 6 }]} // consumer overlay decorations, plain-buffer offsets
  selectionRef={selectionRef} // live selection readback, plain-buffer offsets
/>;
```

Commands (via `ref`): `toggleBold()`, `toggleItalic()`, `getSelection()`, `setSelection()`, `insertText()`, `getFormatsAt(offset)`, `undo()`, `redo()`, `canUndo()`, `canRedo()`.

Controlled-component contract:

- `onChangeMarkdown` fires once per buffer mutation (and once on load if canonicalization changed the bytes of a legacy note). **Adopt the emitted string as your new `value`**; the component never reloads from its own emit.
- All public offsets (selection, `insertText`, `getFormatsAt`, `decorations`) are **plain-buffer UTF-16 indices**, the same currency as the visible text. Markdown-currency offsets belong to you; the exported converter (`markdownToPlainRanges` + `plainIndexToMarkdownIndex` / `markdownIndexToPlainIndex`) maps spans between the two so a single scan of the emitted markdown can drive display.
- Undo/redo lives inside the component as plain+ranges snapshots (styles restore with text, caret preserved). Platform undo events, typing, paste, and IME commits are all reconciled by the same diff-and-adjust rule.
- Paste inserts plain text by design; clipboard formatting is ignored.

## Monospace requirement (hard)

The editor surface MUST render in a fixed-width font. Overlay alignment depends on the invariant _column position == buffer offset_; a proportional font silently breaks it. The component enforces this rather than trusting the theme:

- The default `fontFamily` is the generic `monospace` stack. A theme may swap _which_ monospace font, never _whether_ it is monospace. (Named mono fonts like "Menlo" fall back to proportional system fonts on some Android versions.)
- A dev-mode assertion (bold cell width equals regular cell width; the family is actually fixed-width) ships in the library and warns in development builds.

See [docs/STYLE.md](docs/STYLE.md) for the styling contract and [docs/markdown-dialect.md](docs/markdown-dialect.md) for exactly what markdown is supported, what canonicalizes, and what stays literal.

## Development

```bash
npm install
npm run typecheck
npm test        # jest with coverage thresholds
npm run lint
npm run format:check
npm run example:web   # or: cd example && npm install && npm run dev
```

PRs: see [CONTRIBUTING.md](CONTRIBUTING.md). Commit messages must not contain AI attribution trailers (the commit-msg hook blocks them).

## Scope notes

- Runtime dependencies: none beyond the `react` and `react-native` peer deps.
- The example app in `example/` is a web (vite + react-native-web) consumer of the public API; native platforms are validated by consumers.
- No npm publication: the package is `private: true`; releases happen via git tags.

## License

[MIT](LICENSE) - Applicaudia
