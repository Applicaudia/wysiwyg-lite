# Markdown dialect contract

The markdown this library reads and writes is intentionally tiny. This document is the contract: what is supported, what canonicalizes, what stays literal, and why there is no injection surface.

## Supported syntax

| Input                                       | Buffer (what the user sees)                     | Emit                                             |
| ------------------------------------------- | ----------------------------------------------- | ------------------------------------------------ |
| `**bold**`                                  | bold style range                                | `**bold**` (byte-identical round trip)           |
| `*italic*`                                  | italic style range                              | `*italic*` (byte-identical round trip)           |
| `***bold+italic***`                         | both ranges                                     | `***bold+italic***`                              |
| `\*` and `\\`                               | literal `*` and `\` characters                  | re-escaped as `\*` and `\\`                      |
| `#+ ` heading line (hashes then whitespace) | hashless plain line with a full-line bold range | `**line content**` (canonicalizes on first emit) |

Ranges may nest across styles (italic inside bold). Markers may span newlines; toggle-applied ranges never do.

## Intentional lossiness / canonicalization

The emitter is canonical and STABLE: `plainRangesToMarkdown(parse(emit(parse(md)))) === emit(parse(md))` for every input, verified by golden fixtures. Malformed or legacy input re-canonicalizes once on load (the component emits the canonical form once and the parent adopts it as its baseline):

- **Unclosed markers**: `a **b` becomes literal stars in the buffer and re-emits escaped: `a b\*\*`. The bytes change; the meaning (literal asterisks) is preserved.
- **Unpaired stars**: `a * b` re-emits escaped (`a \* b`).
- **Heading lines**: `## Notes` re-emits as `**Notes**`. Deep headings (`####`, `#####`, ...) are ordinary heading lines; there is no heading structure in this dialect, only a hashless bold line.
- **`####tag` (hashes with no following whitespace) is NOT a heading**; the hashes stay literal text, byte-identical.
- **Hash-only heading lines** (`## ` with no content) canonicalize to an empty line.

## Unsupported syntax behavior

Lists, links, images, code spans/blocks, block quotes, tables, and raw HTML are NOT part of the dialect. They are never interpreted: their bytes flow through as literal text characters (escaped on emit only where the dialect escapes: `*` and `\`). They will render as typed.

## Normalization rules (single source of truth: the converter)

- Scan: greedy `**` toggles bold first, then a leftover `*` toggles italic; `\` escapes the next character; a trailing `\` at a segment end stays literal.
- Emit: closes before opens at the same offset, italic-closes before bold-closes, bold-opens before italic-opens (so adjacent ranges re-scan cleanly and `***` composes symmetrically).
- Literal `*` and `\` are always escaped on emit.
- Same-style ranges never overlap after normalization; identical covering ranges (e.g. a heading line whose content is already bold) merge.

## Untrusted markdown handling (security)

- **No URL schemes**: the dialect has no links, so there is no URL scheme surface to allowlist. Nothing becomes a hyperlink.
- **Raw HTML policy**: HTML is not parsed and never re-parsed; it is opaque text. The component renders text nodes only (React overlays over a native text input); it never uses `dangerouslySetInnerHTML`, never builds HTML from buffer content, and never fetches remote resources. XSS via note content has no pathway.
- **Resource limits**: conversion is a single linear scan over the input string with no recursion and no unbounded allocation beyond the output buffers (plain text + ranges). Malformed input cannot loop or nest exponentially; canonicalization is one deterministic pass.

## Public converter surface

`markdownToPlainRanges(md)` returns `{ plain, bold, italic, plainToMarkdown, markdownLength }`; `plainRangesToMarkdown(plain, bold, italic)` is the inverse. `plainIndexToMarkdownIndex` / `markdownIndexToPlainIndex` map offsets between the buffer and the emitted markdown so consumers can scan markdown once and display on the plain buffer.
