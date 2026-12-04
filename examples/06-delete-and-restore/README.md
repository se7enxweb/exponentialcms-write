# 06: Delete and restore

**Shows:** `deleteContent()` by `nodeId` or `id`, `trash`, `restoreContent()` with and without `parentId`.

```bash
npm run build && npm run examples -- 06
```

| Call | Removes | Status |
|---|---|---|
| `deleteContent({ nodeId })` | that one location (`content/remove` of it) | what the server answers (`DONE`, `TRASHED` or `DELETED`); the mock answers `DONE` while other locations remain |
| `deleteContent({ id })` | every location of the object | `TRASHED` |
| `deleteContent({ id, trash: false })` | the object, for good | `DELETED` |
| `restoreContent({ id, parentId? })` | brings a trashed object back (`content/restore`, `content/create` below the parent); it is published through `content/publish`, so its workflows run | `PUBLISHED` (or what a workflow answers) |

`deleteContent` asks for no `content` (there is nothing left to read). Events: `trash` or `delete` (SDK name
`node.deleted`), then `publish` on restore.
Check the exact statuses your site answers in a contract test.
