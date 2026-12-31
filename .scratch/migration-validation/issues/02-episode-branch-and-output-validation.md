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

## Validation on 2026-12-31

**Branch and render checks passed after a local fix.** Used the local
1.0.3 server on macOS 27.3.1, a temporary Git repository and a six-second
synthetic external MP3 with chapters and two transcripts.

- Discovery stayed on master with no episode branch, unrelated dirty work or
  an active render. A clean selection switched to the unmerged ep-99-01 branch
  with a clean Git status.
- Approval rendered the full video. Clip generation queued successfully but
  originally returned an error referencing the removed clipBaseDirectory.
  With the response corrected, a fresh run returned the actual clip directory
  and completed. A separate server process read generated state and both
  completed jobs from the profile.
- Git showed only changes under content/episode/year25/autumn/99-01-test-episode/.
  Staged files were transcript.md and transcript.vtt. Untracked files were
  chapters.json, index.md, ths-99-01.mp4 and, under clip-videos/, .clip-renders.json,
  .work/date.txt, .work/title.txt, captions.txt and clip-001-000000-000000-test.mp4.
  No checkout state file appeared.
- The external folder gained only ths-99-01.mp3.bak. Approval embeds chapter
  metadata in the source MP3 by design. The literal zero-new-files condition
  therefore remains open. No video, captions or episode state went there.
- The config regression tests cover an escaping year directory and a dangling
  file symlink. No live podcast data was used.
