# Share Drive folder and write its link to Notion

Status: needs-info

Type: task

## Goal

Share the locally created, Drive-synced episode folder with the episode co-hosts and write its URL to the Notion episode's `Google Drive` property.

## Acceptance criteria

- Request only the Drive and Notion permissions required for this operation.
- Resolve the intended Notion episode by its normalized `SS-EE` code.
- Show the target folder and recipients before sharing or updating Notion.
- Report partial completion accurately if sharing succeeds but the Notion update fails.
- Never commit OAuth credentials or tokens.

## Needs clarification

- Which co-host email addresses are authoritative, and where should they be configured?
- Which Google Drive account and OAuth flow should the app use?
- Should an existing share or `Google Drive` URL be replaced, merged, or left unchanged?
