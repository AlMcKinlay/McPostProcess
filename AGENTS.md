# Agent instructions

Follow the consolidated repository guidance in [docs/agents/README.md](docs/agents/README.md).

## Collaboration and Git

- Finish work the user has authorized; avoid unnecessary confirmation questions or
  stopping at a status update while actionable work remains.
- Never push a branch unless the user explicitly permits the push.
- Before handing back, summarize the changes and the checks that passed.

## Completion gate

Do not yield the turn or output a status summary until `npm test` passes and every
item in the task checklist is complete. If a checklist item cannot be completed,
keep working on the remaining items and resolve the blocker before handing back.
