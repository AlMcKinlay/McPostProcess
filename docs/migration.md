# Post-migration status

The migration of the original post-processing application is complete. The packaged
runtime owns the episode-processing code and required assets, persistent profile
data is stored under the user's application data directory, and generated episode
outputs are written under the selected podcast checkout. Migration conflicts are
reported and disable the feature that depends on conflicting data.

## Where episode state lives

The desktop app stores episode state in the profile, separate from generated
files in the podcast checkout. See the [storage layout](../README.md#configuration).
This supersedes the original checkout-based state design in the historical plan below.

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

- [Validate profile setup and recovery](../.scratch/migration-validation/issues/01-profile-setup-and-recovery.md)
- [Validate episode branch checkout and output boundaries](../.scratch/migration-validation/issues/02-episode-branch-and-output-validation.md)
- [Validate clean-user install, update, and rollback](../.scratch/migration-validation/issues/03-clean-user-install-update-rollback.md)
- [Audit the legacy THS checkout for remaining app-owned files](../.scratch/migration-validation/issues/04-legacy-ths-cleanup-audit.md)

If a release or repository cutover is planned later, run the relevant checks with a
disposable checkout. Do not use the user's working podcast checkout for tests that
can change files or branches.

## Deferred design options

- **Keychain storage:** Not implemented. API credentials remain in the profile's
  local companion settings file with user-only file permissions, as documented in
  the application README. Revisit Keychain storage only if the app's credential
  handling requirements change.

---

# Post-processing app repository extraction

> **Historical plan.** The original application migration is complete. This file
> records the rationale and intended extraction steps; its validation and cutover
> checklist is operational history, not a list of unfinished application features.
> The status and out-of-scope operational checks are recorded above.

## Recommendation

Move the post-processing application into a dedicated repository and make that repository the sole owner of its application code, tests, documentation, podcast configuration, CI, Electron packaging, and releases. Keep episode assets, generated episode output, episode state, and episode Git branches in each podcast's own repository.

Use a named podcast profile as the app's boundary to a podcast repository. Ship the THS profile first. Design the profile format so another podcast can later be added without hard-coding THS assumptions into the application, but do not make multi-podcast operation a requirement for the initial migration.

Build the THS-branded Mac app from the new repository. On first setup, the user selects the THS checkout; store that path in the THS profile. Episode selection continues to check out the episode branch in that checkout. Publish downloadable app releases with a manual install/update path for the initial release.

Treat a branded app build and a podcast profile as separate concepts. The THS build is a distribution/branding choice with the THS profile selected by default; profiles remain the data model for repository paths and podcast settings. This permits future branded builds to share the same app code. Whether a user can switch profiles inside a branded build is a later product decision; the first THS app needs only its THS profile.

Do not migrate episode content, secrets, user state, or the THS Git repository. Do not make the THS repository configure or launch the application. The target THS repository contains no post-processing-specific files, scripts, CI, docs, config, ignore rules, or references.

## Why this boundary fits

The code and tests already form a sizeable application area under `scripts/postprocess/`, with dedicated test and Electron build workflows. The Electron wrapper is isolated in its own package. This gives the app a useful extraction seam and meaningful history to preserve.

The current runtime is still coupled to THS in several places:

- `cli.js` resolves the repository root from its own location and prepares the episode workflow there.
- `config.js` reads `postprocess.config.json` from the repository root; the defaults include `content/episode`.
- `web/server.js` reads `config.toml`, writes episode output and state into the checkout, reads/writes repository-local `data/` files, and uses Git for episode branch operations.
- `app/main.js` resolves the checkout from its own location and launches CLI/server code from it.
- Root `package.json`, `.gitignore`, `README.md`, and two GitHub workflows expose or support the tool.

The desired design keeps those responsibilities, but makes the repository path and podcast-specific settings explicit profile inputs rather than facts inferred from the app's own repository location.

## Target shape

The new app repository owns:

- application modules and browser UI;
- unit/integration tests and fixtures that do not contain private episode data;
- app documentation and setup instructions;
- profile schema, defaults, and migration/versioning for profile configuration;
- CI for tests and platform packaging;
- Electron app identity, icon, build configuration, and release workflow.

The THS repository owns only podcast content and its normal site/publishing workflow. It is selected as a configured workspace by the app; it does not contain app config, an app launcher, app docs, app workflows, or app-specific ignore patterns.

The app's user-level configuration should hold named profiles. A profile should identify at least a stable profile id, display name, repository path, and podcast-specific settings. Keep branding/build identity separate from profile identity, and keep UI/runtime preferences that apply to every podcast at the app level. Podcast API credentials should use per-user secure storage, preferably macOS Keychain where practical, keyed by profile and service; do not put secrets in the profile file or podcast checkout. Finalize the schema and secret-storage implementation after cataloguing current config, environment, and data reads.

Classify persistent local files explicitly. Generated episode content and `postprocess-state.json` belong to the podcast checkout. OAuth refresh tokens, Todoist project mappings, chapter image overrides, selected profile/repository paths, and manually selected image files are user-owned app data. `.cache/postprocess/` artifacts and the server lock are scratch/cache data. Move user-owned data to the app's per-user Application Support directory and scratch data to its cache directory, keyed by profile where needed. Define and implement a one-time migration of existing `data/youtube-oauth.json`, `data/todoist-projects.json`, `data/chapter-image-overrides.json`, and `.cache/postprocess/manual-images/`; preserve originals until imported data is confirmed. Do not silently delete these files when removing THS ignore rules or app references.

Episode selection should resolve the selected profile's checkout, determine the selected episode's branch, and perform the existing safety checks and checkout operation in that checkout. Before writes or Git operations, validate that the checkout exists, is a Git worktree, matches the profile's expected repository identity, and that resolved paths remain inside it except explicitly configured external media roots. Show the target checkout and branch before operations with material side effects. No episode media or generated output should be copied into the app repo. Multiple branded apps can share app code while selecting different default profiles; actual profile switching in a branded app is outside the first migration.

## Migration plan

### 1. Inventory and define the extraction contract

Create a complete inventory of files and runtime state owned by post-processing. Classify each as app-owned, podcast-owned, or user-owned. Trace every use of repository root, `config.toml`, `postprocess.config.json`, environment variables, `data/`, `.cache/postprocess/`, `content/episode`, and Git.

Define and document the profile schema and configuration precedence. Make repository path and expected repository identity explicit. Replace implicit `__dirname`-based THS root discovery with a profile-provided workspace adapter. Keep Git and filesystem operations scoped to that configured workspace, and retain current clean-tree/branch safety behavior. Audit symlinks and configured external roots so path checks enforce real containment.

### 2. Prepare the app to run independently

In the current repo, make the app package independently installable and testable before moving it. Add its own dependency manifest/lockfile for runtime and test dependencies, an app-level test command, and a development launch command. Remove assumptions that the app repo is the podcast repo.

Implement first-run profile selection and persistence. Add a THS profile using the selected checkout path and migrated THS-specific settings. Ensure secrets and per-user state are not committed. Build an adapter around podcast operations so future podcast profiles can supply paths/settings without embedding THS-specific logic in generic app modules.

Inventory and migrate persistent local data before removing its old locations. Make migration idempotent and provide a preview/backup or rollback path with clear reporting for imported, skipped, and conflicting files. Decide how existing THS-specific environment variable names work during transition, then document their deprecation rather than retaining undocumented parallel configuration paths.

Change Electron startup to use the selected profile and launch the app's bundled/current code against the configured checkout. Build the THS-branded app identity from app-repo release configuration rather than a developer path. Keep a clear recovery path for a moved or missing checkout. The installed app must own all executable runtime code and assets; it must not load app modules from the THS checkout.

### 3. Validate before extraction

Use a disposable local clone of THS. Verify:

1. clean install from the app package's lockfile;
2. the complete app test suite;
3. production Electron packaging for the target Mac architecture;
4. first-run profile setup and subsequent launch using a stored THS checkout path;
5. read-only episode discovery against the clone;
6. episode selection checks out the expected episode branch in the clone;
7. the clone's working tree has no content, state, or generated-output changes after the read-only validation;
8. an end-to-end test with a disposable fixture confirms writes and state remain inside the configured podcast checkout when write paths are exercised;
9. path validation rejects a non-Git directory, wrong Git remote, moved checkout, and path traversal/symlink cases before changing files or branches;
10. local-data migration preserves OAuth, Todoist, image override, and manual image data, is safe to rerun, and leaves originals recoverable until confirmed;
11. the packaged app launches without a terminal, a checkout path baked into the build, or executable modules loaded from THS;
12. a clean macOS user can install/update from the downloadable release and recover from a moved checkout.

Do not use the user's working THS checkout for trial runs that may change files or branches. Keep artifacts and temporary profiles out of both repositories.

### 4. Extract history and move ownership

Create the new repository by extracting the relevant `scripts/postprocess` history, including the code and relevant historical changes, rather than copying only the current snapshot. Review the extracted history for accidentally retained credentials or private episode data before publishing it.

Move app-owned source, tests, documentation, configuration templates, Electron packaging, and workflows. Update paths and CI triggers for the new root. Establish the downloadable release workflow and produce the first THS-branded build. Document manual install/update, profile setup, and checkout recovery. Each release should identify version, supported macOS/architecture, and artifact integrity information, with install, update, and rollback instructions. Decide whether releases are private or public before publishing; do not expose private podcast config or data through public release artifacts.

Switch the THS user entry point to the installed app and confirm profile/data migration. After the new release has been validated, remove every post-processing-owned item from THS: source, app wrapper, workflows, root package scripts, README links/instructions, committed config/templates, ignore entries, and remaining references. Handle ignored local config and state deliberately: report what was imported, retained as a recoverable backup, or safe to remove. Search the complete tracked THS tree for `postprocess` and related old paths; investigate every match and leave only general historical content if an intentional exception is explicitly accepted. Verify a clean clone contains no references. The intended final state has no post-processing references in THS.

### 5. Cut over and stabilize

Install and launch the released THS app against the existing THS checkout. Confirm that episode branch operations still occur in THS and that state/output stay there. Confirm update installation and rollback/reinstall instructions. Remove the old app build from the THS workflow and stop using the old launcher only after this cutover succeeds.

## Main risks and mitigations

- **Checkout path and Git safety:** A missing, moved, or wrong checkout could target the wrong repo. Require explicit profile selection, validate the checkout identity, show the resolved path, and preserve existing dirty-tree and branch safety checks.
- **Workspace boundary:** A profile path alone is not a security boundary. Validate repository identity, canonical paths, symlinks, and explicitly allowed external asset roots before writes, branch switches, or subprocesses; test rejection paths.
- **Podcast assumptions:** `config.toml`, content paths, episode naming, and publishing integrations may be THS-specific. Inventory and isolate these behind the profile/workspace boundary; test with a fixture podcast profile before claiming generic support.
- **User data and secrets:** Existing data spans `data/`, `.cache/postprocess/`, local config, environment variables, and episode output. Classify ownership, use per-user secure storage for secrets/tokens, and migrate persistent state without loss or surprising leftovers in THS.
- **History extraction:** Extracted history can bring along sensitive material. Review historical blobs and the resulting repository before making it public.
- **Mac distribution and trust:** Separate repo ownership does not solve signing/notarization or release integrity. Document signing status and Gatekeeper behavior, publish verifiable artifacts, and explicitly decide private/public release visibility before the first release.
- **THS-specific behavior:** Platform/social links, host names, episode numbering, output paths, Todoist parent ids, integrations, YouTube channel identity, and naming assumptions may live outside obvious config. Classify each as profile data, app behavior, or podcast workspace data before extraction.
- **Bundled runtime dependencies:** ffmpeg/ffprobe, Python/mutagen, fonts, and PATH behavior rely on the host. Document and validate supported versions and diagnostics; decide separately whether dependencies are bundled. Do not imply the app is self-contained if tools remain external.
- **Profile/build relationship:** A branded app and a profile are distinct. Keep branding and default-profile selection in release/build config, not duplicated in profile data; specify that profile switching is outside the first THS app's scope.
- **Ownership split:** The app can release independently of THS, but changes to the profile contract may affect the THS workflow. Version the profile schema and include compatibility/migration tests.

## Completion criteria

- The standalone app repo installs, tests, packages, and releases without checking out app code from THS.
- The installed THS app uses a user-selected THS checkout and performs episode branch operations there.
- THS-specific settings are held by the app's THS profile; no app config is required in THS.
- Episode assets, generated outputs, episode state, and Git branches remain in THS.
- A disposable-clone validation passes without unexpected working tree changes.
- The THS repository has no remaining post-processing source, launch path, config, docs, workflows, ignore rules, or references.
- A future podcast can be represented as another named profile without changing the core app architecture, while actual multi-podcast operation remains outside the initial migration scope.
- The THS-branded app has no hard-coded developer checkout path, and runtime modules do not come from THS.
- Existing user-owned tokens, mappings, image overrides, and manual image assets have a documented and tested migration to app-owned per-user storage.
- External tools and macOS installation/update requirements are accurately documented and validated on a clean user setup.
