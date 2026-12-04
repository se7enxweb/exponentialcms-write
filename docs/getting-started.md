# Getting started

**What this is.** A guided first hour with `@exponentialcms/write`: from an empty project to creating, updating,
previewing, publishing, moving and removing content. **When to use it.** You have read access working with
`@exponentialcms/client` (or are starting fresh) and now want to change content from code: an import, an editor tool,
a form handler, a migration.

Quick example:

```ts
import { apiKey, createClient } from '@exponentialcms/client';
import { createWriter } from '@exponentialcms/write';

const writer = createWriter(createClient({ url: 'https://www.example.com', auth: apiKey(process.env['EXPONENTIAL_API_KEY'] ?? 'expk_missing') }));
const { status, contentId } = await writer.createContent({ parentId: 2, classIdentifier: 'folder', fields: { name: 'News' } });
```

## Before you start

| You need | Why | Where |
|---|---|---|
| Node.js 20+ (or another runtime with `fetch`) | the client sends the requests | `node --version` |
| An Exponential 6 site with the GraphQL API on and **mutations on** in the siteaccess | mutations are off where `MutationsEnabled=disabled` | `./console exp:graphql:status --siteaccess=site` |
| A personal API key with `graphql:read` **and** `graphql:write` | every mutation signs in; anonymous mutations are refused by default | My account > API access, or `exp:graphql:enable --key-for=<login> --mutations --apply` |
| The key's owner holds the policies for what you do | the server checks `content/create`, `content/edit` ... per change | Roles and policies in the administration |
| A **test** site | everything here changes content | never practice on production |

No site yet? The [examples](../examples/README.md) run against an in-memory repository that answers like a site.

## Step 1: install

```bash
npm install @exponentialcms/write @exponentialcms/client
```

The writer has no dependency of its own; it uses any client with a `request()` method, normally
`@exponentialcms/client`. Other package managers: [installation.md](installation.md).

## Step 2: a writer

```ts
import { apiKey, createClient } from '@exponentialcms/client';
import { createWriter } from '@exponentialcms/write';

const client = createClient({
  url: 'https://www.example.com',
  siteaccess: 'site',
  auth: apiKey(process.env['EXPONENTIAL_API_KEY'] ?? 'expk_missing'),
});
const writer = createWriter(client);
```

Keep the key on the server. Never ship a key that may write to a browser.

## Step 3: create content

```ts
const folder = await writer.createContent({
  parentId: 2,                 // the node to create below
  classIdentifier: 'folder',   // the class
  fields: { name: 'News' },    // attribute identifier => value
});
console.log(folder.status, folder.contentId, folder.nodeId, folder.content?.url); // PUBLISHED 59338 57446 /news
```

The answer is a `ContentPayload`: `status`, `contentId`, `nodeId`, `version`, and `content` (`id name url` unless
you ask for other fields).

## Step 4: fields of other datatypes

Values are the **string format** of each datatype. Rich text takes plain text or simple HTML:

```ts
await writer.createContent({
  parentId: 60,
  classIdentifier: 'ng_article',
  fields: [
    { identifier: 'title', value: 'Ten minutes of mobility' },
    { identifier: 'intro', value: 'Stand up.\n\nStretch.', format: 'TEXT' },
    { identifier: 'body', value: '<p>Every <strong>morning</strong>.</p>', format: 'HTML' },
  ],
});
```

The full table of formats: [field-formats.md](field-formats.md).

## Step 5: update

```ts
const updated = await writer.updateContent({ id: 312, fields: { title: 'Twelve minutes of mobility' } });
console.log(updated.version); // a new version; the other fields kept their value
```

## Step 6: a draft, a preview, then publish

```ts
const draft = await writer.updateContent({ id: 312, fields: { title: 'Draft title' }, publish: false });
const { token } = await writer.createPreviewToken({ id: 312, version: draft.version ?? 1, ttl: 600 });
const seen = await writer.preview(token); // what the editor will see
await writer.publishDraft({ id: 312, version: draft.version ?? 1 });
```

Details: [drafts-and-previews.md](drafts-and-previews.md).

## Step 7: move, hide, remove

```ts
await writer.moveContent({ nodeId: 868, newParentId: 70 });
await writer.hideContent({ nodeId: 868 });
await writer.deleteContent({ id: 312 });        // to the trash
await writer.restoreContent({ id: 312 });       // and back
```

Details: [locations-and-removal.md](locations-and-removal.md).

## Step 8: handle what can go wrong

```ts
import { ExponentialGraphQLError } from '@exponentialcms/client';

try {
  const result = await writer.publishDraft({ id: 312, version: 7 });
  if (result.status === 'PENDING') console.log('waiting for approval');
} catch (error) {
  if (error instanceof ExponentialGraphQLError && error.hasCode('FORBIDDEN')) console.error('not allowed');
  else throw error;
}
```

Every code and status: [errors-and-retries.md](errors-and-retries.md).

## Where next

| You want to | Read |
|---|---|
| write many changes in one request | [batches.md](batches.md) |
| upload images and files | [uploads.md](uploads.md) |
| sections and object states | [sections-and-states.md](sections-and-states.md) |
| every option | [configuration.md](configuration.md) |
| every export | [api-reference.md](api-reference.md) |
| test without a site | [testing.md](testing.md) |
| run it safely in production | [security.md](security.md), [performance.md](performance.md) |
