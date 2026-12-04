# Batches (deep dive)

**What this is.** Several mutations in one request with `writer.batch()`, `mutations.*` and `buildMutation()`: how
they run, what happens on failure, and how to send mutations the writer has no method for. **When to use it.** Bulk
changes, a move plus a hide, imports.

Quick example:

```ts
import { mutations } from '@exponentialcms/write';

const [moved, hidden] = await writer.batch([
  mutations.moveContent({ nodeId: 868, newParentId: 556 }),
  mutations.hideContent({ nodeId: 868 }),
]);
```

## How a batch runs

`batch(specs)` builds one document, `mutation ExponentialBatch(...)`, with one field per spec, aliased `m0`, `m1` ...,
and variables `m0_<arg>`, `m1_<arg>` ... with the GraphQL types of each spec:

```graphql
mutation ExponentialBatch($m0_nodeId: Int!, $m0_newParentId: Int!, $m1_nodeId: Int!) {
  m0: moveContent(nodeId: $m0_nodeId, newParentId: $m0_newParentId) { status contentId nodeId version content { id name url } }
  m1: hideContent(nodeId: $m1_nodeId) { status contentId nodeId version content { id name url } }
}
```

The GraphQL specification runs the fields of a mutation **one after the other**, in order. The answers come back as
an array in the order of the specs.

## No transaction

There is no transaction across the mutations of a batch. A mutation that fails answers `null` with an error whose
`path` is its alias; the ones before it keep what they did. `@exponentialcms/client` then throws
`ExponentialGraphQLError`: `error.data` maps aliases to answers, `error.errors[n].path[0]` names the failed alias.
Later mutations in the batch may still have run: check every alias in `error.data`.

To get data and errors without an exception, build the document yourself and send it with `allowPartial`:

```ts
import { buildMutation, mutations } from '@exponentialcms/write';

const { query, variables, aliases } = buildMutation([mutations.hideContent({ nodeId: 868 }), mutations.hideContent({ nodeId: 869 })]);
const result = await client.execute<Record<string, unknown>>(query, variables, { mutation: true, allowPartial: true });
for (const alias of aliases) console.log(alias, result.data[alias] ?? 'failed');
```

## Specs

`mutations.<name>(input, select?)` returns a `MutationSpec`: `{ field, args, answer }`. It checks input exactly like
the method of the same name and leaves out `undefined` arguments. `deleteContent` and `createPreviewToken` take no
`select`.

A spec of your own sends a mutation the writer has no method for, such as one of a schema extension:

```ts
import { buildMutation, type MutationSpec } from '@exponentialcms/write';

const subscribe: MutationSpec = {
  field: 'newsletterSubscribe', // a schema extension's mutation on your site
  args: { listId: { type: 'Int!', value: 57 }, email: { type: 'String!', value: 'reader@example.com' } },
  answer: 'status',
};
const { query, variables } = buildMutation([subscribe], 'Subscribe');
await client.request(query, variables, { mutation: true });
```

## Sizing

| | |
|---|---|
| per request | one round trip and one request start-up for all mutations |
| per mutation | the full kernel operation, as if sent alone |
| document size | at most `MaxQueryLength` (100 000 bytes) with the variables in the body |
| rate limit | a batch is one request |
| advice | 10 to 50 mutations per batch; sequential batches |

## Edge cases

- `batch([])` throws `TypeError: Nothing to write`.
- The same mutation twice in one batch is fine: aliases keep them apart.
- Uploads in a batch work (multipart, one part per file).
- A batch is a mutation: never retried by the client.
