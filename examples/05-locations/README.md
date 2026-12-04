# 05: Locations

**Shows:** `moveContent()`, `addLocation()`, `hideContent()`, `revealContent()`.

```bash
npm run build && npm run examples -- 05
```

| Method | Needs (policies) | Status |
|---|---|---|
| `moveContent({ nodeId, newParentId })` | `content/edit` and `content/remove` of the location, `content/create` below the new parent | `DONE` |
| `addLocation({ id, parentId })` | `content/create` below the parent | `DONE`; `nodeId` is the new location |
| `hideContent({ nodeId })` | `content/hide` | `DONE`; the subtree is hidden |
| `revealContent({ nodeId })` | `content/hide` | `DONE` |

Every one of them emits an event of the journal (`move`, `hide`, `reveal`, and `mutation`), so webhooks purge the
right cache tags. A top-level location is never moved or removed.
