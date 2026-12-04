# Permissions and workflows (short)

**What this is.** The one-paragraph summary of who may write; the full page is
[authentication.md](authentication.md). **When to use it.** A quick reminder.

Quick example: a mutation the policies refuse throws with the code `FORBIDDEN`:

```ts
import { ExponentialGraphQLError } from '@exponentialcms/client';

await writer.hideContent({ nodeId: 2 }).catch((error: unknown) => {
  if (error instanceof ExponentialGraphQLError && error.hasCode('FORBIDDEN')) console.warn('not allowed');
});
```

- **Who may write.** An OAuth token (the user's own policies) or a personal API key with `graphql:read` and
  `graphql:write` (its owner's policies). Anonymous requests are refused unless the siteaccess allows anonymous
  mutations. Mutations are `POST` only.
- **What.** `content/create`, `content/edit`, `content/remove`, `content/hide`, `section/assign`, `state/assign` ...
  per mutation ([the table](authentication.md#policies-per-mutation)). Not readable: `NOT_FOUND`; readable but not
  changeable: `FORBIDDEN`.
- **Workflows** run: an approval answers `PENDING`, a cancelling workflow `CANCELLED`.
- **Read-only siteaccesses** (`MutationsEnabled=disabled`) answer `DISABLED`.
- **Audit.** Every mutation is recorded on the server (`content.graphql.mutation`) with its request id.
