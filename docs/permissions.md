# Permissions and workflows

The writer adds no rule of its own; the server decides:

- **Who may write.** A request signs in with an OAuth token (the user's own policies) or a personal API key with the
  scopes `graphql:read` and `graphql:write` (its owner's policies). An anonymous request is refused unless the
  siteaccess allows anonymous mutations. Mutations are `POST` only.
- **What.** `content/create` below the parent for the class and language, `content/edit` of the object,
  `content/remove`, `content/hide`, `content/move`. Content the user may not read is `NOT_FOUND`; content the user may
  read but not change is `FORBIDDEN`. Classes and fields the schema hides are never written.
- **Workflows.** The kernel's operations run with their workflows: an approval answers `PENDING`, a cancelling
  workflow `CANCELLED`.
- **Read-only siteaccesses.** `MutationsEnabled=disabled` answers `DISABLED`.
- **Audit.** Every mutation is recorded on the server (`content.graphql.mutation`), with the request id.

The kernel documentation: `doc/eng-us/features/6.0/graphql.md`, "Mutations".
