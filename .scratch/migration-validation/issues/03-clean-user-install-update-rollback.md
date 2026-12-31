# Validate clean-user install, update, and rollback

Status: ready-for-human

Type: task

## Goal

Verify the downloadable macOS app can be installed, updated, and recovered by a clean user account.

## Acceptance criteria

- Install and launch the documented release on a clean macOS user account.
- Confirm Gatekeeper/signing behavior matches the published instructions.
- Update from the previous supported release and verify profile/data preservation.
- Follow the documented rollback or reinstall procedure and verify the app can launch again.
- Confirm checksums and release architecture/version match the installed artifact.
- Record any required manual steps or errors and update install documentation if needed.

## Validation on 2026-12-31

**Partial pass.** Downloaded the v1.0.3 arm64 ZIP and SHA256SUMS.txt from
GitHub Releases. The ZIP matched the published SHA-256 digest. The extracted
bundle reports version 1.0.3 and an arm64 executable.

On macOS 27.3.1, codesign reported an ad hoc signature without a Team ID.
The spctl assessment failed with “code has no resources but signature indicates
they must be present”. A browser download and first launch on a clean account
remain unverified. Document the signing status and verify the actual prompt,
upgrade from 1.0.2, profile preservation and rollback on that account.
The installed app was left in place.
