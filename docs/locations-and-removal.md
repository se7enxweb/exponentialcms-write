# Locations, removal and the trash (deep dive)

**What this is.** Moving, adding locations, hiding and revealing, removing to the trash or for good, and restoring.
**When to use it.** Reorganizing content trees, archiving, clean-ups.

Quick example:

```ts
await writer.moveContent({ nodeId: 868, newParentId: 70 });   // move a location
await writer.addLocation({ id: 312, parentId: 556 });          // one more place for the object
await writer.hideContent({ nodeId: 868 });                     // hide the subtree
await writer.deleteContent({ id: 312 });                       // every location, to the trash
await writer.restoreContent({ id: 312, parentId: 2 });         // back, below node 2
```

## Objects and locations

A content **object** can be placed at several **locations** (nodes); one is its main location. Methods take either
the object's `id` or a location's `nodeId`, as the table says:

| Method | Takes | Acts on |
|---|---|---|
| `moveContent` | `nodeId`, `newParentId` | that location and its subtree |
| `addLocation` | `id`, `parentId` | the object: one more location |
| `hideContent`, `revealContent` | `nodeId` | that location and its subtree |
| `deleteContent({ nodeId })` | `nodeId` | that one location |
| `deleteContent({ id })` | `id` | every location of the object |
| `restoreContent` | `id`, optional `parentId` | the trashed object |

## Moving

`moveContent({ nodeId, newParentId })` moves the location with everything below it. URL aliases change: the page's
`url` is new, and the server's URL history usually redirects the old one. Events: `move` with `oldParentNodeId` and
`newParentNodeId`, so front ends purge both parents.

## Hiding

`hideContent({ nodeId })` hides the location and everything below it from users who may not see hidden content
(visitors). Editors still see it. `revealContent` undoes it. Hidden is not secret: use policies for that.

## Removing

| Call | Result |
|---|---|
| `deleteContent({ nodeId })` | removes that location (the object stays when it has others) |
| `deleteContent({ id })` | removes every location: the object goes to the trash |
| `deleteContent({ id, trash: false })` | removes the object for good: no restore |

A top-level location is never removed. Removing a location removes its subtree too: check what is below before
removing a folder.

## Restoring

`restoreContent({ id })` brings a trashed object back below its original parent; `parentId` places it elsewhere
(needed when the original parent is gone). It is published through `content/publish`, so its workflows run (the
status may be `PENDING`). Needs `content/restore` and `content/create` below the parent.

## Events and caches

| Call | Event kinds | Front ends purge |
|---|---|---|
| move | `move`, `mutation` | the object, the location, old and new parent |
| hide / reveal | `hide` / `reveal`, `mutation` | the object, the location, the parent |
| delete | `trash` / `delete`, `mutation` | as above |
| addLocation | `mutation` | (no location event: purge `c<object>` on `content.mutated` if you list it) |

## Edge cases

- Moving a location below itself or its own subtree is refused by the server.
- Emptying the trash is not a mutation of the API; do it in the administration.
- Ids of removed content are not reused.
