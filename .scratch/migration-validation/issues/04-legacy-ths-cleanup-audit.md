# Audit legacy THS checkout for remaining app-owned files

Status: needs-info

Type: research

## Goal

Confirm the legacy THS repository no longer contains post-processing-owned source, launch paths, configuration, documentation, workflows, ignore entries, or references.

## Acceptance criteria

- Search the full tracked tree for `postprocess` and known legacy paths.
- Inspect ignored local configuration and state deliberately without exposing secrets.
- Classify each match as removed, retained intentionally with a reason, or requiring action.
- Verify a clean clone has no unintended post-processing references.
- Record the audit result and any cleanup follow-up.

## Needs information

Identify the authoritative legacy THS checkout/repository and confirm whether the audit should include ignored local files. Do not inspect or alter an active user checkout until a disposable clone is available.
