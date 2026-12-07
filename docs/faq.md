# FAQ

**What this is.** Short answers about `@exponentialcms/write`. **When to use it.** Before opening an issue.

Quick example: *Can I write without the writer?* Yes, it only builds documents:

```ts
await client.request(
  'mutation ($id: Int!) { hideContent(nodeId: $id) { status } }',
  { id: 868 },
  { mutation: true },
);
```

**Why a writer at all?** Typed inputs, checked before sending; correct GraphQL variable types; every mutation marked
so it is never retried; batches with aliases; one payload type.

**Does it need `@exponentialcms/client`?** No dependency. It needs an object with `request()`; the client is the
normal choice and also sends uploads as multipart.

**Why is my mutation not retried on a 503?** It may have run. See
[errors-and-retries.md](errors-and-retries.md#why-mutations-are-not-retried).

**Is a batch a transaction?** No. Earlier mutations keep their effect when a later one fails.

**How do I write rich text?** `{ identifier, value, format: 'TEXT' }` (paragraphs from plain text) or `format: 'HTML'`
(simple HTML).

**How do I write a date?** As a Unix time in seconds: `String(Math.floor(date.getTime() / 1000))`.

**How do I write a relation list?** Object ids joined with `-`: `'312-313'`.

**Can I upload from a URL?** Fetch it into a `Blob` and use `uploadImage`; or send the server's `uploadFromUrl`
mutation with a `MutationSpec` of your own (the server fetches it from allowed hosts).

**Can visitors write from a browser?** Only with their own OAuth token and roles that allow exactly that. Never with
a key.

**How do I empty the trash?** Not through this API yet; in the administration.

**How do I find an object I created earlier?** Give it a `remoteId` and query `content(remoteId:)`.

**Why does `content` lack a field I wrote?** `select` decides the answer's fields (default `id name url`).

**Which server version do I need?** Exponential 6.0 with the GraphQL API and mutations on; `assignSection`,
`setObjectStates` and `restoreContent` need kernel 6.0.15 (from 2026-12-03).

**Is it free?** MIT, GNU LGPL v2.1 or later, or GNU GPL v2.0 or later, at your choice (see [LICENSING.md](../LICENSING.md)).
