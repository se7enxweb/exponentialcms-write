# Errors, statuses and retries

**What this is.** Everything that can come back from a write: the errors the writer throws itself before sending,
the errors of the client and the server's codes, the statuses that are not errors (`PENDING`, `CANCELLED`), partial
batches, why mutations are not retried, and why there is no offline queue. **When to use it.** Writing error handling for imports, editor tools and
form handlers.

Quick example:

```ts
import { ExponentialError, ExponentialGraphQLError } from '@exponentialcms/client';

try {
  const result = await writer.publishDraft({ id: 312, version: 4 });
  if (result.status === 'PENDING') console.log('an approver has to accept it');
  if (result.status === 'CANCELLED') console.log('a workflow stopped it');
} catch (error) {
  if (error instanceof ExponentialGraphQLError) console.error(error.codes, error.requestId);
  else if (error instanceof ExponentialError) console.error(error.kind, 'the mutation may or may not have run');
  else throw error; // a TypeError of the writer: a bug in the input
}
```

## Three layers

| Layer | Throws | When |
|---|---|---|
| the writer | `TypeError` | the input cannot be a valid mutation: caught **before** anything is sent |
| the client | `ExponentialError` subclasses | transport, HTTP status, or a GraphQL answer with errors |
| the server | nothing: it answers | codes in `errors[].extensions.code`, statuses in the payload |

## Errors of the writer (`TypeError`, nothing sent)

| Message | From |
|---|---|
| `Not an attribute identifier: <x>` | `toFieldInputs`: an identifier with other characters than letters, digits, `_`, `-` |
| `Not a field format: <x>` | a `format` other than `RAW`, `TEXT`, `HTML` |
| `The upload of a file field is a Blob or a File (sent as a multipart request)` | `upload` that is not a `Blob` |
| `deleteContent takes exactly one of id and nodeId` | both or neither |
| `uploadImage takes the file as a Blob or a File` | `file` that is not a `Blob` |
| `A state is group/state by identifier, not <x>` | `setObjectStates` |
| `The selection has unbalanced braces` | `select` |
| `The selection is empty or has unbalanced braces` | `preview(token, select)` |
| `Nothing to write` | `batch([])`, `buildMutation([])` |
| `Not an operation name: <x>` | `buildMutation` |

Spec functions (`mutations.*`) and methods throw these synchronously when called; methods return a rejected promise
only for errors that come back from the client. (`writer.updateContent(...)` with a bad `select` throws at the call,
not in the promise.)

## Server codes a mutation can answer

Thrown by `@exponentialcms/client` as `ExponentialGraphQLError`; read `codes` or `hasCode()`.

| Code | Meaning for a write | What to do |
|---|---|---|
| `FORBIDDEN` | anonymous, a key without `graphql:write`, the user's policies refuse it; for `preview`: an invalid or expired token | sign in as a user who may; check the key's scopes and the owner's roles |
| `NOT_FOUND` | the content or location is not there, or the user may not read it; a draft version that does not exist | check ids; a query of the same id answers `null` in that case |
| `BAD_USER_INPUT` | a wrong argument: a missing required field, a value in the wrong format, an unknown state, a cursor, a file over the limit | fix the input; the message says which |
| `DISABLED` | mutations are off in this siteaccess (`MutationsEnabled=disabled`) | use the writable siteaccess |
| `VALIDATION` | the document does not fit the schema: an unknown class field in `select`, a mutation the server does not have (an older kernel without `assignSection`) | fix `select`; upgrade the server |
| `PARSE` | not valid GraphQL (a broken `select` that still balances its braces) | fix `select` |
| `DEPTH_LIMIT`, `COMPLEXITY_LIMIT` | a `select` too deep or too large | select less |
| `RATE_LIMITED` | over the rate limit (HTTP 429): thrown as `ExponentialRateLimitError` | slow down; see below |
| `INTERNAL` | an error of the server's code | report it with `requestId` |

The codes are a stable contract of the server: decide by them, never by messages (they are translated).

## Statuses that are not errors

| `status` | Meaning |
|---|---|
| `PUBLISHED` | the version is published |
| `DRAFT` | a draft was left (`publish: false`) |
| `PENDING` | an approval workflow holds the publish: nothing is visible yet |
| `CANCELLED` | a workflow cancelled the operation: nothing changed |
| `DONE` | a move, hide, reveal, location, section or state change was made |
| `TRASHED` | moved to the trash |
| `DELETED` | removed for good |

Always switch on `status` after a write that may meet a workflow.

## Partial batches

A batch is one request; the server runs its mutations one after the other with **no transaction across them**. A
mutation that fails answers `null` with an error whose `path` names its alias; those before it keep what they did. The
client throws `ExponentialGraphQLError`; `error.data` has the answers by alias:

```ts
import { ExponentialGraphQLError } from '@exponentialcms/client';
import { mutations } from '@exponentialcms/write';

try {
  await writer.batch([mutations.hideContent({ nodeId: 868 }), mutations.moveContent({ nodeId: 1, newParentId: 2 })]);
} catch (error) {
  if (!(error instanceof ExponentialGraphQLError)) throw error;
  const done = error.data as Record<string, unknown>;         // { m0: {...}, m1: null }
  const failed = error.errors.map((e) => e.path?.[0]);         // ['m1']
  console.log(done, failed);
}
```

Design batches so that a partial result is acceptable, or undo by hand. See [batches.md](batches.md).

## Why mutations are not retried

The writer marks every call `mutation: true`; `@exponentialcms/client` then sends it **once**, whatever the failure.
A request that timed out, or whose connection dropped, may have been executed: sending it again could create a
second object, publish twice or move twice.

| Failure | Did it run? | Safe reaction |
|---|---|---|
| `ExponentialGraphQLError` | no (refused) or partly (batch) | read the codes |
| `ExponentialHttpError` 502/503/504 | unknown | look before retrying (query the content) |
| `ExponentialNetworkError`, `ExponentialTimeoutError` | unknown | look before retrying |
| `ExponentialAbortError` | unknown if the request had left | look before retrying |
| `ExponentialRateLimitError` | no (refused before running) | wait `retryAfterMs`, retry |
| `ExponentialShieldChallengeError` | no | exempt the API from the browser check |

"Look before retrying" in practice: give created content a `remoteId` and query `content(remoteId:)` before creating
again (example 13), or read the version number before publishing again.

`retry: { retryMutations: true }` on the client switches automatic retries on for mutations. Use it only when every
write you send is idempotent.

`preview()` is a query (`mutation: false`): the client retries it as any query.

## Online only: no offline queue

The writer sends a mutation at the moment you call it and keeps nothing: there is **no offline queue**, no local
store and no background resend. When the network is down, the call rejects (`ExponentialNetworkError`,
`ExponentialTimeoutError`) and the write is in your hands. This is on purpose: a queued write sent minutes or hours
later can meet content that changed in between, a key that expired or a workflow that now holds it, and only your
application knows whether it should still happen.

What to do on a network error:

1. **Find out whether it ran.** The request may have reached the server before the connection dropped. Read before
   you write again: `content(remoteId:)` for a create, the current version number for an update or a publish, the
   node's parent for a move.
2. **Make writes safe to repeat.** Give created content a `remoteId` from your own id (`import:<guid>`,
   `form:<submission id>`): a second attempt can then look it up and update instead of creating a duplicate. Updates
   that set whole field values are safe to repeat; a move or a publish is not, so check first.
3. **Keep unsent work yourself.** A form or an editor that must survive going offline stores the input in its own
   storage (IndexedDB, a database table, a job queue) and calls the writer again when it is back online, after step 1.
   A server-side import does the same with its job queue and its own retry policy.

```ts
import { ExponentialNetworkError, ExponentialTimeoutError } from '@exponentialcms/client';

const remoteId = 'form:2026-12-06-0042';
try {
  await writer.createContent({ parentId: 556, classIdentifier: 'ng_article', remoteId, fields: { title: 'Hello' } });
} catch (error) {
  if (!(error instanceof ExponentialNetworkError || error instanceof ExponentialTimeoutError)) throw error;
  // it may have run: look before sending it again
  const found = await client.request<{ content: { id: number } | null }>('query ($r: String!) { content(remoteId: $r) { id } }', { r: remoteId });
  if (!found.content) console.log('not created: keep the input and try again when the network is back');
}
```

## Rate limits

A key may send `RateLimit` requests (600 by default) per 60 s. An import of thousands of items should batch
(several mutations per request) and pace itself; on `ExponentialRateLimitError` wait `retryAfterMs` and resend that
request (it was refused before running).
