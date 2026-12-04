# 13: An import keyed by remote id

**Shows:** a create-or-update loop with `createContent({ remoteId })`, `updateContent()` and a query of
`@exponentialcms/client`.

```bash
npm run build && npm run examples -- 13
```

- Give every imported object a **remote id** built from the source's own id (`import:<guid>`). Looking it up first
  makes the import safe to run again: the second run writes new versions instead of duplicates.
- Run the writes one after the other. Each publish runs the kernel's workflows and writes the event journal;
  thousands of parallel publishes load the site for nothing.
- Every update is a new version. A site that keeps a limited number of versions per object archives the oldest; run
  imports only when the source changed, or compare before writing.
- Imports through `@exponentialcms/write` are audited (`content.graphql.mutation`) with the key that ran them: give
  the import its own key.
