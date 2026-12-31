# Validate episode branch checkout and output boundaries

Status: ready-for-agent

Type: task

## Goal

Verify selecting an episode checks out its episode branch when safe, and that app-owned generated episode/video outputs remain under the selected podcast checkout even when source media is stored outside it.

## Acceptance criteria

- With a clean disposable checkout and an existing episode branch, selecting that episode switches to the expected `ep-SS-EE` branch.
- Dirty work, an absent branch, or an active job prevents unsafe switching.
- Discovery and source-media reads can use the configured external media root.
- Approve, full-episode video render, and clip generation write generated outputs under the configured output root in the checkout.
- Verify job state persists under the disposable profile’s `episode-state/` across restarts and no state file appears in the checkout.
- A post-run status check records all changed paths and confirms no output was written beside external source MP3s.
- Symlinked output paths that escape the checkout are rejected.
