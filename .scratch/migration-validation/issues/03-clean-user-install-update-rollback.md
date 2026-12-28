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
