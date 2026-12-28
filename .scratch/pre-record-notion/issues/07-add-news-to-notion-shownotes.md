# Add existing news items to Notion shownotes

Status: needs-info

Type: task

## Goal

Populate the episode page's Game News or shownotes section from the existing source used by the post-processing workflow.

## Acceptance criteria

- Identify the source and map its items into the correct Notion page section.
- Preview additions and avoid duplicating items on retries.
- Keep the operation scoped to the selected episode's Notion page.
- Report permission, schema, and partial-write failures clearly.

## Needs clarification

- What is the authoritative source for the existing news items?
- What Notion block structure and formatting should be created?
- Should this append, replace, or reconcile existing shownotes?
