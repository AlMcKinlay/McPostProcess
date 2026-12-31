# Validate profile setup and recovery

Status: resolved

Type: task

## Goal

Verify first-run setup and recovery using a disposable podcast checkout.

## Acceptance criteria

- A clean profile can select a disposable Git checkout and launch.
- A subsequent launch uses the stored checkout without prompting again.
- A missing or moved checkout presents a recovery path and can be repaired by selecting the checkout again.
- A wrong repository or invalid selection is rejected before app operations start.
- No test data is written to the user's normal profile or podcast checkout.

## Evidence

Record the platform, app build/version, disposable checkout used, and observed outcomes. Do not include secrets or private episode data.

## Validation on 2026-12-31

**Partial pass on macOS 27.3.1.** Electron ran the local 1.0.3 source with
isolated user data and scripted file picker responses. A disposable Git checkout
with the THS origin launched, reopened without a prompt and launched again
after moving the checkout and selecting it through recovery. A non-Git folder
was rejected. The smoke check waited for the window to load.

**Failed** — a fresh profile accepted the same fixture with an unrelated
origin and loaded the UI. The current check compares a saved remote on later
launches. Validate the intended repository before seeding settings or saving
a new or repaired profile. Retest with both SSH and HTTPS THS remotes.

## Resolution

Passed on macOS using the local Electron source and isolated profile directories.
Scripted selections rejected an unrelated GitHub owner before first-run settings
were created and again during recovery. The THS SSH checkout launched, then
recovered at a new path using HTTPS with settings preserved byte-for-byte.
The next launch reused the stored checkout without a prompt.
