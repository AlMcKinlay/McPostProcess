## Agent skills

### Issue tracker

Issues live as local Markdown files under `.scratch/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Use the five default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, and `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: read root `GLOSSARY.md` and `docs/adr/` when present. See `docs/agents/domain.md`.

## Completion gate

Do not yield the turn or output a status summary until `npm test` passes and every
item in the task checklist is complete. If a checklist item cannot be completed,
keep working on the remaining items and resolve the blocker before handing back.
