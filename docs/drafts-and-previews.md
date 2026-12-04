# Drafts, preview tokens and publishing (deep dive)

**What this is.** The draft workflow: leaving drafts, previewing them with tokens without signing in, publishing a
version, and how approval workflows fit in. **When to use it.** Editor tools, headless previews, staged imports.

Quick example:

```ts
const draft = await writer.updateContent({ id: 312, fields: { title: 'Draft title' }, publish: false });
const preview = await writer.createPreviewToken({ id: 312, version: draft.version ?? 1, ttl: 900 });
const content = await writer.preview(preview.token, 'id name ... on ng_article { title }');
const result = await writer.publishDraft({ id: 312, version: draft.version ?? 1 });
```

## Versions

Every write makes a new **version** of the object (numbered from 1). One version per language is published; the others
are drafts or archived. A payload's `version` is the version the call made or published.

| Call | Makes | Status |
|---|---|---|
| `createContent({ publish: false })` | version 1, a draft | `DRAFT` |
| `updateContent({ publish: false })` | a new draft | `DRAFT` |
| `translateContent({ publish: false })` | a draft in the new language | `DRAFT` |
| `publishDraft({ id, version })` | publishes that draft | `PUBLISHED`, `PENDING` or `CANCELLED` |

Keep `contentId` and `version` from the payload: `publishDraft` needs both.

## Preview tokens

`createPreviewToken({ id, version?, language?, ttl? })` answers `{ token, expires, contentId, version }`:

- valid `ttl` seconds (server default `PreviewTokenTtl` 3600, at most `MaxPreviewTokenTtl`);
- signed with the site's secret key; no table; refused (`FORBIDDEN`) once expired, changed, or after the secret key
  was rotated;
- reads **one version in one language**;
- needs no sign-in to use: whoever has it reads that version.

`writer.preview(token, select?)` runs the query `preview(token: $token) { <select> }`. It is a query, not a mutation:
an anonymous writer (a client without `auth`) is enough, and the client may retry it.

```ts
import { createClient } from '@exponentialcms/client';
import { createWriter } from '@exponentialcms/write';

const reader = createWriter(createClient({ url: 'https://www.example.com' })); // no credentials
declare const token: string;
const draft = await reader.preview<{ name: string }>(token, 'name');
```

In a web front end, the preview route of `@exponentialcms/client` (`createPreviewHandler`) checks the token and keeps
it in an `HttpOnly` cookie; pages then read `preview(token:)` and send private, uncached answers.

## Approval workflows

When the site hangs an approval workflow on `content/publish`, `publishDraft` (and any publishing write) answers
`PENDING`: the version waits for an approver in the administration. When approved, the kernel publishes it and the
event journal gets the `publish`/`update` event then. A workflow can also cancel (`CANCELLED`).

```ts
const result = await writer.publishDraft({ id: 312, version: 5 });
switch (result.status) {
  case 'PUBLISHED': console.log('live'); break;
  case 'PENDING': console.log('waiting for approval'); break;
  case 'CANCELLED': console.log('a workflow stopped it'); break;
  default: console.log(result.status);
}
```

## Edge cases

- Publishing a version that is already published, archived, or does not exist answers `NOT_FOUND` (or the server's
  code for it); check the version number.
- Publishing an older draft when a newer version was published since: the server decides; avoid it by publishing the
  draft you just made.
- A preview token of a published version works too (it reads that version).
- Drafts accumulate: the site's version limits archive or remove old ones. Clean up abandoned drafts in the
  administration.
