# @exponentialcms/write

The typed mutations of the GraphQL API of [Exponential](https://github.com/se7enxweb/exponential): create content,
write new versions, translate, publish drafts, make preview tokens and read drafts with them, move, hide, reveal, add
locations, remove, and batches of them in one request.

Every mutation runs the kernel's own operations (`content/publish`, `content/move` ...) under the policies of the user
the request signs in as, with the workflows that hang on them: an approval answers `PENDING`, a workflow that cancels
answers `CANCELLED`. Nothing here gets around a permission.

> Status: 0.1.0, not published yet.

## Use

```ts
import { createClient, apiKey } from '@exponentialcms/client';
import { createWriter } from '@exponentialcms/write';
import { fieldInput } from '@exponentialcms/datatypes';

// a server: a personal API key with graphql:read and graphql:write
const client = createClient({ url: 'https://www.example.com', siteaccess: 'site', auth: apiKey(process.env.EXPONENTIAL_API_KEY!) });
const writer = createWriter(client);

const created = await writer.createContent({
  parentId: 556,
  classIdentifier: 'ng_article',
  fields: [
    fieldInput('title', 'ezstring', 'Ten minutes of mobility'),
    fieldInput('intro', 'ezxmltext', 'Stand up.\n\nStretch.', 'TEXT'),
  ],
  publish: false,                                  // leave a draft
});

const { token } = await writer.createPreviewToken({ id: created.contentId!, version: created.version!, ttl: 600 });
const draft = await writer.preview(token, 'name ... on ng_article { intro { html } }');   // also without signing in
await writer.publishDraft({ id: created.contentId!, version: created.version! });
```

`fields` is a list of `FieldInput` (`identifier`, `value`, `format`), or an object of attribute identifier to value
for plain values (`{ name: 'News' }`). `@exponentialcms/datatypes` writes each datatype's format;
`@exponentialcms/codegen` writes `FieldInputsByClass`, the fields each class takes.

## The mutations

| Method | Server mutation |
|---|---|
| `createContent({ parentId, classIdentifier, fields, language?, remoteId?, publish? })` | `createContent` |
| `updateContent({ id, fields, language?, publish? })` | `updateContent` (the other fields keep their value) |
| `translateContent({ id, language, fields?, publish? })` | `translateContent` |
| `publishDraft({ id, version })` | `publishDraft` |
| `deleteContent({ id } or { nodeId }, trash?)` | `deleteContent` (to the trash unless `trash: false`) |
| `moveContent({ nodeId, newParentId })` | `moveContent` |
| `hideContent({ nodeId })`, `revealContent({ nodeId })` | `hideContent`, `revealContent` |
| `addLocation({ id, parentId })` | `addLocation` |
| `createPreviewToken({ id, version?, language?, ttl? })` | `createPreviewToken` |
| `assignSection({ nodeId, sectionId, scope? })` | `assignSection` (kernel 6.0.15 from 2026-12-03) |
| `setObjectStates({ id, states: ["group/state"] })` | `setObjectStates` (the same) |
| `restoreContent({ id, parentId? })` | `restoreContent` (the same) |
| `uploadImage({ parentId, file, name?, alt?, ... })` | `uploadImage` (the file a Blob or File; the client sends it multipart) |
| `preview(token, select?)` | the query `preview(token:)` |

Each content mutation answers a `ContentPayload`: `status` (`PUBLISHED`, `DRAFT`, `PENDING`, `CANCELLED`, `DONE`,
`TRASHED`, `DELETED`), `contentId`, `nodeId`, `version`, and `content` with the fields of `select` (default
`id name url`).

## Batches

```ts
import { mutations } from '@exponentialcms/write';

const answers = await writer.batch([
  mutations.moveContent({ nodeId: 868, newParentId: 556 }),
  mutations.hideContent({ nodeId: 868 }),
  mutations.addLocation({ id: 312, parentId: 70 }),
]);
```

One request; the server runs the mutations one after the other. There is no transaction across them: a mutation that
fails answers `null` with an error, and the ones before it keep what they did. The client throws an
`ExponentialGraphQLError` whose `data` holds the answers that came.

## Errors

Errors come from the client: `ExponentialGraphQLError` with the server's codes (`FORBIDDEN` for content the user may
read but not change, `NOT_FOUND` for content the user may not read, `BAD_USER_INPUT`, `DISABLED` when the siteaccess
is read-only). A mutation is never retried by the client unless you ask (`retry: { retryMutations: true }`).

## Not yet

Emptying the trash is not a mutation of the GraphQL
API yet, or not in this package; they follow with the kernel.

## License

GNU General Public License v2.0 or (at your option) any later version. Copyright (C) Exponential Foundation and 7x.
