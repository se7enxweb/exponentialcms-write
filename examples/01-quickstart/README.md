# 01: Quick start

Creates a client that may write, a writer over it, and one new folder.

**Shows:** `createWriter()`, `ExponentialWriter.createContent()`, fields as an object, `ContentPayload`,
`DefaultContent`.

```bash
npm run build && npm run examples -- 01
```

To write to a real **test** site, drop `fetch: site.fetch`, set `url`, and use a key whose owner may create folders
below node 2. Never run examples that write against production.

What to look at:

- the writer sends one `POST` with the document `mutation ExponentialWrite(...)` and typed variables (`m0_parentId`,
  `m0_fields` ...);
- the answer is a `ContentPayload`: `status`, `contentId`, `nodeId`, `version`, `content` (`id name url` by default).
