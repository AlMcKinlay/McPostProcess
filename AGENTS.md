# Agent instructions

Follow the consolidated repository guidance in [docs/agents/README.md](docs/agents/README.md).

## Collaboration and Git

- Finish work the user has authorized; avoid unnecessary confirmation questions or
  stopping at a status update while actionable work remains.
- Never push a branch unless the user explicitly permits the push.
- Before handing back, summarize the changes and the checks that passed.

## Commit messages

For every commit in this repository, write the subject as `type(projectname): commit message`.

- Use `feat` for new features, `fix` for bug fixes, and `chore` for other work, including tests, docs, dependencies and tooling.
- Use the affected project's directory name as the scope, such as `app` or `web`. Use `mcpostprocess` for repository-wide changes.
- Keep the message short and start with an imperative verb. Use the same format for PR titles so squash commits follow the convention.

Examples

- `feat(app): add profile selection`
- `fix(web): return the clip output directory`
- `chore(mcpostprocess): document commit conventions`

## Completion gate

Do not yield the turn or output a status summary until `npm test` passes and every
item in the task checklist is complete. If a checklist item cannot be completed,
keep working on the remaining items and resolve the blocker before handing back.
