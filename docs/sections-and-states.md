# Sections and object states (deep dive)

**What this is.** Changing an object's section and its object states. **When to use it.** Publishing workflows built
on states (review, approved), access control by section, bulk re-sectioning.

Quick example:

```ts
await writer.assignSection({ nodeId: 60, sectionId: 6 });                        // the subtree into section 6
await writer.setObjectStates({ id: 312, states: ['review/approved'] });
```

Both need kernel 6.0.15 (from 2026-12-03) or later on the server; an older server answers `VALIDATION` (unknown
field).

## Sections

`assignSection({ nodeId, sectionId, scope? })` puts the content at a location into a section.

| `scope` | Changes |
|---|---|
| `subtree` (server default) | the object and everything below the location that the user may assign |
| `object` | only the object at the location |

Needs `section/assign` for that section. Sections drive policies (a role limited to a section) and designs: changing a
section can make content visible or invisible to some users at once.

## Object states

`setObjectStates({ id, states })` sets states, each written `group/state` by identifier (`review/approved`). Setting a
state replaces the object's state in that group. The whole call is refused when one state is unknown
(`BAD_USER_INPUT`) or `state/assign` does not allow it (`FORBIDDEN`). The kernel's own state groups (identifiers
starting with `ez`, such as the lock state) are not set here.

The writer checks the shape before sending: exactly one `/`, no spaces (`TypeError` otherwise).

## Events

Both emit a `mutation` event (SDK name `content.mutated`), not a publish. A front end whose pages depend on sections
or states purges on `content.mutated` too.
