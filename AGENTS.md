# AGENTS.md

AI agent instructions for this repository. A library repo: the rules here are a small, strict subset of full-app discipline. When a rule is unclear, prefer the smallest change that satisfies the public contract.

## Purpose

This repo is a controlled cross-platform markdown WYSIWYG editor component for React Native and React Native Web (TypeScript, MIT). The component takes a markdown string in and produces a markdown string out. Formatting vocabulary is fixed: **BOLD**, _ITALIC_, and NORMAL only; new marker kinds are an owner-level decision, never an agent-level one. A fixed-width font is mandatory on the editor surface (see STYLE.md for why). Runtime dependencies are limited to the `react` and `react-native` peer deps; everything else is devDependencies.

## Architecture

- `src/core/`: platform-neutral editing engine. Marker model, offset math, markdown serialization/deserialization, toggle logic. No React, no imports from `src/native/` or `src/web/`.
- `src/native/` and `src/web/`: platform mirrors.
- `src/components/`: the shared React component shell consumed by both platforms.
- `example/`: a minimal RN + RNW app exercising the component. Not published.

**CRITICAL: thin platform mirrors (zero logic duplication).** `src/native/*` and `src/web/*` hold ONLY genuine platform-SDK bindings or diverging runtime primitives (native TextInput behavior vs DOM/contentEditable). Shared orchestration, toggle/retry/offset policies, or identical method forwarding (more than 10 lines) MUST live in a shared `src/core/*` factory/helper taking a minimal platform-bindings struct. Never copy-paste a web mirror into `native/` (or vice versa) as a "mirror". Mirrors MAY import the shared shell (`src/components/`) and core; NOTHING may import a mirror (mirrors are leaves, reachable only via `platform.ts` / `platform.native.tsx`).

## Commands

- `npm install`
- `npm run typecheck` (tsc --noEmit)
- `npm test` (jest)
- `npm run example:web` / example app per its own README

Scoped checks during a change are fine and preferred: `npx tsc --noEmit` plus jest on the touched suites. Run the full suite before declaring done. Agents running shared-machine checks must not run parallel full suites; one run, once.

## Constraints (CRITICAL)

- **No new dependencies without owner approval.** This includes transitive additions from a suggested snippet. If a snippet needs a package to work, stop and report instead of installing.
- **No runtime network access.** The component never fetches, phones home, or reads remote config. Pure local editing only.
- **No secrets.** No keys, tokens, or credentials anywhere in the repo, tests, or examples.
- **Markdown stays the I/O format; the editing buffer is plain text.** The component's editing buffer is a plain-text string plus `bold[]`/`italic[]` style ranges held in component state. Markdown<->plain+ranges conversion fires ONLY at load and on buffer mutations (emitted out via `onChangeMarkdown`); a parent `value` triggers a buffer reload ONLY when it differs from the last emitted markdown (identity guard). Never feed a per-keystroke emit back through the controlled value. Conversion is lossless and canonical-stable (second pass byte-identical); golden fixtures pin this.
- **Offsets stay plain-buffer UTF-16 indices.** All public offsets (selection readback, `setSelection`, `insertText`, format queries) are indices into the PLAIN buffer, never markdown offsets and never visual coordinates. Markdown-currency offsets belong to the consumer; the converter exposes a plain<->markdown index map for consumers that scan markdown and display on the buffer.
- **Commands, not markup surgery.** Formatting is applied via imperative commands (`toggleBold`, `toggleItalic`) that operate on buffer+ranges with caret-word expansion; never by injecting marker characters into the visible text. The editor surface shows NO markdown syntax.
- **Controlled-component semantics are load-bearing.** External value updates, callback ordering and update-loop prevention have dedicated tests (update loop = the classic controlled-editor failure). The component owns caret/selection internally; a reload from `value` restores the caret only per an explicit consumer request, never implicitly.
- **No workarounds.** Never mock data or shim around a missing dependency; fix inclusion properly. Never claim a TS/lint/test error is "pre-existing": errors on the branch get fixed.

## Code quality

Follow `guidelines-typescript.md` in this repo: no magic strings, named math, contracts at boundaries, thin mirrors. Concise code; the shortest working diff wins. No speculative abstractions, single-implementation interfaces, or config for values that never change.

## Git rules

- **Never force push** (`--force` / `--force-with-lease`), except removing accidentally committed sensitive data.
- **No AI attribution trailers.** Commit-msg hook (lefthook) blocks `Co-Authored-By`, "Generated with" footers, and AI noreply addresses. Do not add them; do not try to bypass the hook.
- **Commit style:** conventional commits, concise (`fix(core): ...`, `feat(editor): ...`, `docs: ...`). One logical change per commit.
- On a feature branch: commit per milestone and push at milestones. Ask before merging.

## CI

GitHub Actions on hosted ubuntu: typecheck, lint, jest on push and PR. CI publishes no artifacts and no packages; releases are an explicit, owner-driven step. Do not add artifact uploads "for later": failure logs only, short retention.

## Definition of done

Typecheck, lint, and the full jest suite pass on your branch; the example app renders the changed surface on web and native (or the change is core-only and covered by unit tests); the diff contains no placeholder success, no-op mutation, or disabled controls claiming to work.
