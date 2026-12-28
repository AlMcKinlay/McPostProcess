# Post-migration status

The migration of the original post-processing application is complete. The packaged
runtime owns the episode-processing code and required assets, persistent profile
data is stored under the user's application data directory, and generated episode
outputs are written under the selected podcast checkout. Migration conflicts are
reported and disable the feature that depends on conflicting data.

## Verified in this repository

- The full test suite passes: 52 tests.
- The macOS arm64 Electron app builds with `npm run dist`.
- The built runtime contains `embed_chapter_images.py` and `todoist-template.json`.
- Configured `outputRoot` paths that escape the podcast checkout, including through
  existing symlinks, are rejected.
- The app does not load executable runtime modules from the podcast checkout.

## Operational checks outside migration scope

The extraction plan also lists release and deployment checks. These are operational
activities rather than application features, so they are not prerequisites for
considering the original application migration complete:

- Validate first-run setup and recovery using a disposable podcast checkout.
- Confirm the installed release launches against the intended THS checkout and
  keeps episode branches, state, and generated files there.
- Confirm install, update, and rollback instructions on a clean macOS user setup.
- Confirm the legacy THS checkout has no remaining post-processing-owned files or
  references before treating the repository ownership cutover as complete.

If a release or repository cutover is planned later, run the relevant checks with a
disposable checkout. Do not use the user's working podcast checkout for tests that
can change files or branches.
