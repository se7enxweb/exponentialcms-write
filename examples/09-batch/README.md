# 09: Batches

**Shows:** `ExponentialWriter.batch()`, the spec functions of `mutations`, partial failure.

```bash
npm run build && npm run examples -- 09
```

- `batch(specs)` sends one request: `mutation ExponentialBatch(...)` with the aliases `m0`, `m1` ... The server runs
  the fields of a mutation one after the other, as the GraphQL specification says.
- The answers come back as an array in the order of `specs` (`null` for a mutation that failed).
- **There is no transaction across them.** A mutation that fails answers `null` and an error; the ones before it keep
  what they did. The client throws `ExponentialGraphQLError`; its `data` holds the answers by alias (`m0`, `m1`) and
  each error's `path` names the alias that failed.
- A batch is a mutation: never retried by the client unless `retryMutations` is on.
- Every spec function checks its input when you call it, so a bad batch throws before anything is sent.
