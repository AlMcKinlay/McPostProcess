# Audit legacy THS checkout for remaining app-owned files

Status: ready-for-human

Type: research

## Goal

Confirm the legacy THS repository no longer contains post-processing-owned source, launch paths, configuration, documentation, workflows, ignore entries, or references.

## Acceptance criteria

- Search the full tracked tree for `postprocess` and known legacy paths.
- Inspect ignored local configuration and state deliberately without exposing secrets.
- Classify each match as removed, retained intentionally with a reason, or requiring action.
- Verify a clean clone has no unintended post-processing references.
- Record the audit result and any cleanup follow-up.

## Validation on 2026-12-31

**Tracked tree passed.** YaManicKill/ths master and remote HEAD both
resolved to bfab027. A disposable shallow clone was clean. Case-insensitive
searches of tracked paths and contents for post-processing name variants,
launcher variables, template, embedding script and legacy data filenames
returned no matches.

**Local files retained.** A read-only inventory of ignored paths found three
legacy JSON backups (OAuth, Todoist mappings and chapter overrides), 44 manual
images and generated caches in the old checkout. Preserve backups pending
profile verification. Five ignored public build files named postprocess-state.json
need review before publishing that build directory. Rebuild the site from a clean
tree and verify those files are absent from deployment. No credential contents
were read and no local files were removed.
