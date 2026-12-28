# Validate profile setup and recovery

Status: ready-for-agent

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
