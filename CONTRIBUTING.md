# Contributing

Small, strict repo. The shortest working diff that satisfies the public contract wins.

## Setup

```bash
npm install
npx lefthook install   # activates the pre-commit and commit-msg hooks
cd example && npm install && npm run dev   # optional: web example app
```

## Before you open a PR

Run the same gates CI runs:

```bash
npm run test:ci   # format:check + lint + typecheck + jest with coverage thresholds
```

## Rules

- **Conventional commits**, concise: `fix(core): ...`, `feat(editor): ...`, `docs: ...`. One logical change per commit.
- **No AI attribution trailers.** The commit-msg hook rejects `Co-Authored-By:` lines, "Generated with" footers, and the robot emoji. Do not add them; do not try to bypass the hook.
- **Never force push** (`--force` / `--force-with-lease`), except to remove accidentally committed sensitive data.
- **No new dependencies without owner approval**, including transitive additions. Runtime dependencies stay at zero (react/react-native are peers).
- Follow `AGENTS.md` and `docs/guidelines-typescript.md`: no magic strings (marker syntax lives in `src/core/tokens.ts`), thin platform mirrors, contracts at boundaries, concise code.
- Changed converter behavior needs golden fixtures in `src/__fixtures__/markdown-round-trip.json` plus a note in `docs/markdown-dialect.md`.
- The editing buffer is plain text: never add features that render markup, hide characters, or desync screen columns from buffer offsets (see `docs/STYLE.md`).

## PR review

Reviewers check: lossless round trip preserved, offsets still plain-buffer currency, platform mirrors still thin, tests at the narrowest level that verifies the risk.
