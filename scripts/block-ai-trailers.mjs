// Commit-msg hook: rejects AI attribution trailers. Attribution is a human
// decision in this org; AI-generated commits land without co-author trailers.
import { readFileSync } from 'node:fs';

const BLOCKED_PATTERNS = [
  { pattern: /co-authored-by:/i, label: 'Co-Authored-By trailer' },
  { pattern: /generated with/i, label: '"Generated with" footer' },
  { pattern: /🤖/, label: 'AI attribution emoji' },
];

const commitMessageFile = process.argv[2];
if (!commitMessageFile) {
  console.error('usage: block-ai-trailers.mjs <commit-msg-file>');
  process.exit(1);
}

const message = readFileSync(commitMessageFile, 'utf8');
for (const { pattern, label } of BLOCKED_PATTERNS) {
  if (pattern.test(message)) {
    console.error(`Rejected: commit message contains an AI attribution trailer (${label}).`);
    console.error('This repository does not accept AI attribution trailers.');
    process.exit(1);
  }
}
