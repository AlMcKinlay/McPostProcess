# Agent instructions

Follow the consolidated repository guidance in [docs/agents/README.md](docs/agents/README.md).

## Completion gate

Do not yield the turn or output a status summary until `npm test` passes and every
item in the task checklist is complete. If a checklist item cannot be completed,
keep working on the remaining items and resolve the blocker before handing back.
