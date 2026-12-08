# Caching: what a write changes downstream

**What this is.** What happens to caches when the writer changes content: the server's response cache, the event
journal and its webhooks and subscriptions, the cache tags front ends purge, and what a mutation answer itself is.
**When to use it.** You write content and need front ends, CDNs or search indexes to show it.

Quick example, the events a publish produces, as a front end's webhook receiver sees them:

```ts
import { sdkEventName, tagsForEvent } from '@exponentialcms/client';

// after writer.updateContent({ id: 312, ... }) on node 868 below 556, the server sends:
const event = { id: 'e1', event: 'update', time: '2026-12-04T10:00:00Z', objectId: 312, nodeIds: [868], parentNodeIds: [556] };
sdkEventName(event.event); // 'content.published'
tagsForEvent(event);       // ['c312', 'l868', 'pl556', 'l556', 'p556', 'dq']
```

## The writer caches nothing

It sends each mutation and returns its answer. A mutation's answer is never cached by the server, carries no cache
tags, and must not be cached by you.

## What each mutation emits

Every successful mutation writes events to the server's event journal, after its transaction. Webhooks and
subscriptions deliver them; front ends purge by them.

| Method | Journal kinds | SDK name |
|---|---|---|
| `createContent` (published) | `publish`, `mutation` | `content.published`, `content.mutated` |
| `createContent` with `publish: false` | `mutation` | `content.mutated` |
| `updateContent`, `translateContent`, `publishDraft` (published) | `update` (or `publish` for a first version), `mutation` | `content.published` |
| `deleteContent` | `trash` or `delete`, `mutation` | `node.deleted` |
| `moveContent` | `move`, `mutation` | `node.moved` |
| `hideContent` / `revealContent` | `hide` / `reveal`, `mutation` | `node.hidden` / `node.revealed` |
| `addLocation`, `assignSection`, `setObjectStates` | `mutation` | `content.mutated` |
| `restoreContent` | `publish`-type events of the restore, `mutation` | |
| `uploadImage` | as `createContent` | |
| a `PENDING` publish | nothing is published until approval; then the approval's publish emits | |

`mutation` events name the mutation (`event.mutation`: `createContent`, `moveContent` ...). The journal is written
only while somebody listens (a webhook or subscriptions).

## The server's own caches

- The **response cache** of persisted queries expires as a whole on every publish and every view-cache clear. Nothing
  to do.
- The site's **view cache** and HTTP cache are purged by the kernel's own operations, exactly as for a change in the
  administration.

## Front ends and CDNs

A front end tags its cached answers with `cacheTags` and purges on webhook events; see `@exponentialcms/client`'s
caching guide. From the writer's side:

- a publish purges `c<object>`, `l<node>`, `pl<parent>`: the page itself and lists of its parent;
- a move purges both the old and the new parent;
- a section or state change emits only `mutation`: a front end that shows section- or
  state-dependent content should purge on `content.mutated` too;
- a draft (`publish: false`) changes nothing visible: no purge needed.

## Reading your own write

Right after a mutation, a front end's cache may still hold the old answer until the webhook arrives (seconds: the
cronjob part `graphqlwebhooks` sends them). Use the mutation's own answer (`select` what you need) instead of
re-reading through a cache:

```ts
const payload = await writer.updateContent({ id: 312, fields: { title: 'New' } }, { select: 'id name url modified' });
console.log(payload.content); // fresh from the server, never cached
```
