# 10: Building documents yourself

**Shows:** `buildMutation()`, `MutationSpec`, the `select` argument of the spec functions, `operationName`.

```bash
npm run build && npm run examples -- 10
```

Use `buildMutation` when the writer's methods are not enough:

- to pass request options the writer does not pass (`allowPartial`, `headers`, `operationName` of your own);
- to send a mutation of a **schema extension** the writer has no method for (write a `MutationSpec` by hand);
- to log or persist the exact document.

Each spec gets the alias `m<index>`; its variables the prefix `m<index>_`, with the GraphQL types of the spec. Always
send it with `mutation: true`, so the client never retries it.
