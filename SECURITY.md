# Security Policy

## Reporting a vulnerability

Report security issues to **security@applicaudia.se**. TODO(owner): confirm this mailbox is monitored before the first public announcement.

Please include: the commit SHA you tested against, the platform (web/native), peer versions, and a minimal reproduction (synthetic markdown only; do not send real notes).

## Scope notes

The component is a local text editor: no network access, no telemetry, no remote config, no secret handling. The markdown dialect has no links, no HTML interpretation, and the component renders text nodes only, so note content has no script-execution pathway. If you find any exception to that, it is by definition a vulnerability.
