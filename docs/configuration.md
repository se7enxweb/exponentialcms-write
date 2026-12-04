# Configuration reference

**What this is.** Every option and input of `@exponentialcms/write`: the writer itself, `WriteOptions`, the input of
each mutation with its type, default and an example, field inputs, `buildMutation`, and the client options that
matter for writing. **When to use it.** Whenever you pass an argument and want to know exactly what it does.

Quick example, the options every call takes:

```ts
await writer.updateContent(
  { id: 312, fields: { title: 'New title' }, language: 'eng-US', publish: true },
  { select: 'id name url ... on ng_article { title }', signal: AbortSignal.timeout(15_000) },
);
```

## The writer

`createWriter(executor)` and `new ExponentialWriter(executor)` take one argument and nothing else:

| Argument | Type | Default | Description |
|---|---|---|---|
| `executor` | `GraphQLExecutor` | (required) | An `ExponentialClient` of `@exponentialcms/client`, or any object with its `request(query, variables, options)` method. |

Everything else (site, siteaccess, credentials, timeouts, retries) is configured on the **client**; see
[Client options for writing](#client-options-for-writing).

## `WriteOptions` (the second argument of every method)

| Option | Type | Default | Description |
|---|---|---|---|
| `select` | `string` | `'id name url'` | The selection of `content` in the answer, without the outer braces. `''` asks for no content. Braces must balance (`TypeError` otherwise). Not taken by `deleteContent`, `createPreviewToken` and `batch`. |
| `signal` | `AbortSignal` | none | Cancels the request (`ExponentialAbortError` from the client). A mutation already received by the server may still run. |

```ts
await writer.createContent({ parentId: 2, classIdentifier: 'folder', fields: { name: 'A' } }, { select: '' });                 // no content
await writer.createContent({ parentId: 2, classIdentifier: 'folder', fields: { name: 'B' } }, { select: 'id mainLocation { id }' });
```

## Mutation inputs

Arguments left `undefined` are **not sent**, so the server's default applies. Types are the GraphQL types the writer
declares for the variables.

### `createContent(input, options?)`

| Field | Type | GraphQL | Default | Description |
|---|---|---|---|---|
| `parentId` | `number` | `Int!` | (required) | The node to create below. |
| `classIdentifier` | `string` | `String!` | (required) | The class (`folder`, `ng_article`). |
| `fields` | `Fields` | `[FieldInput!]!` | (required) | The fields; a new object needs every required field. |
| `language` | `string` | `String` | the siteaccess's first language | The language of the first version (`eng-US`). |
| `remoteId` | `string` | `String` | made by the server | A stable external id (imports). |
| `publish` | `boolean` | `Boolean` | `true` (server) | `false` leaves a draft. |

### `updateContent(input, options?)`

| Field | Type | GraphQL | Default | Description |
|---|---|---|---|---|
| `id` | `number` | `Int!` | (required) | The content object id. |
| `fields` | `Fields` | `[FieldInput!]!` | (required) | Only these change; the others keep their value. `{}` is allowed. |
| `language` | `string` | `String` | the main language | The translation to write. |
| `publish` | `boolean` | `Boolean` | `true` (server) | `false` leaves a draft. |

### `translateContent(input, options?)`

| Field | Type | GraphQL | Default | Description |
|---|---|---|---|---|
| `id` | `number` | `Int!` | (required) | |
| `language` | `string` | `String!` | (required) | The new language. |
| `fields` | `Fields` | `[FieldInput!]` | none | Written over the copy of the main language. |
| `publish` | `boolean` | `Boolean` | `true` (server) | |

### `publishDraft(input, options?)`

| Field | Type | GraphQL | Description |
|---|---|---|---|
| `id` | `number` | `Int!` | |
| `version` | `number` | `Int!` | The draft's version number (from the payload that made it). |

### `deleteContent(input, options?)`

| Field | Type | GraphQL | Default | Description |
|---|---|---|---|---|
| `id` | `number` | `Int` | | Every location of the object. Exactly one of `id` and `nodeId` (`TypeError` otherwise). |
| `nodeId` | `number` | `Int` | | One location. |
| `trash` | `boolean` | `Boolean` | `true` (server) | `false` removes for good. |

`options` takes `signal` only; the payload has no `content`.

### `moveContent`, `hideContent`, `revealContent`, `addLocation`

| Method | Fields |
|---|---|
| `moveContent` | `nodeId: number` (`Int!`), `newParentId: number` (`Int!`) |
| `hideContent`, `revealContent` | `nodeId: number` (`Int!`) |
| `addLocation` | `id: number` (`Int!`), `parentId: number` (`Int!`) |

### `assignSection(input, options?)`

| Field | Type | GraphQL | Default | Description |
|---|---|---|---|---|
| `nodeId` | `number` | `Int!` | (required) | The location whose content changes section. |
| `sectionId` | `number` | `Int!` | (required) | The section. |
| `scope` | `'subtree' \| 'object'` | `String` | `subtree` (server) | `object`: only that object. |

### `setObjectStates(input, options?)`

| Field | Type | GraphQL | Description |
|---|---|---|---|
| `id` | `number` | `Int!` | |
| `states` | `string[]` | `[String!]!` | Each `group/state` by identifier (`review/approved`); checked for that shape before sending (`TypeError`). |

### `restoreContent(input, options?)`

| Field | Type | GraphQL | Default | Description |
|---|---|---|---|---|
| `id` | `number` | `Int!` | (required) | The trashed object. |
| `parentId` | `number` | `Int` | the original parent | Needed when the original parent is gone. |

### `uploadImage(input, options?)`

| Field | Type | GraphQL | Default | Description |
|---|---|---|---|---|
| `parentId` | `number` | `Int!` | (required) | |
| `file` | `Blob` | `Upload!` | (required) | A `Blob` or `File`; anything else throws `TypeError`. |
| `name` | `string` | `String` | server's choice | The name of the new image. |
| `alt` | `string` | `String` | none | The alternative text. |
| `classIdentifier` | `string` | `String` | the server's image class | Another image class. |
| `fieldIdentifier` | `string` | `String` | the server's | The `ezimage` field of that class. |
| `nameIdentifier` | `string` | `String` | the server's | The name field of that class. |
| `language` | `string` | `String` | the siteaccess's | |
| `publish` | `boolean` | `Boolean` | `true` (server) | |

### `createPreviewToken(input, options?)`

| Field | Type | GraphQL | Default | Description |
|---|---|---|---|---|
| `id` | `number` | `Int!` | (required) | |
| `version` | `number` | `Int` | the server's choice | The version the token reads. |
| `language` | `string` | `String` | the server's choice | |
| `ttl` | `number` | `Int` | `PreviewTokenTtl` (3600 s) | Seconds; at most `MaxPreviewTokenTtl`. |

`options` takes `signal` only. The answer is a `PreviewToken`.

### `preview(token, select?, options?)`

| Argument | Type | Default | Description |
|---|---|---|---|
| `token` | `string` | (required) | From `createPreviewToken`. |
| `select` | `string` | `'id name url'` | Not empty; braces balanced (`TypeError`). |
| `options` | `{ signal?: AbortSignal }` | | Sent as a **query** (`mutation: false`). |

### `batch(specs, options?)`

| Argument | Type | Description |
|---|---|---|
| `specs` | `MutationSpec[]` | At least one (`TypeError: Nothing to write`). Made by `mutations.*`. |
| `options` | `{ signal?: AbortSignal }` | |

## Field inputs

| `FieldInput` field | Type | Default | Description |
|---|---|---|---|
| `identifier` | `string` | (required) | The attribute identifier; letters, digits, `_`, `-` (`TypeError` otherwise). |
| `value` | `string` | none | The string format of the datatype. |
| `format` | `'RAW' \| 'TEXT' \| 'HTML'` | `RAW` (server) | `TEXT` and `HTML` for rich text only. |
| `upload` | `Blob` | none | The file of a file field. |

The object form `{ identifier: value }` takes `string`, `number` (sent as `String(n)`) and `boolean` (`'1'`/`'0'`).
See [field-formats.md](field-formats.md).

## `buildMutation(specs, operationName?)`

| Argument | Type | Default | Description |
|---|---|---|---|
| `specs` | `MutationSpec[]` | (required) | At least one. |
| `operationName` | `string` | `'ExponentialWrite'` | A GraphQL name (`TypeError` otherwise). `batch()` uses `ExponentialBatch`. |

## The `select` argument of `mutations.*`

Every spec function but `deleteContent` and `createPreviewToken` takes `select` as its second argument, with the same
rules as `WriteOptions.select`.

## Client options for writing

Set on `createClient` of `@exponentialcms/client`:

| Option | Recommended for writing | Why |
|---|---|---|
| `auth` | `apiKey(...)` with `graphql:read` + `graphql:write`, or a user's `bearerToken(...)` | anonymous mutations are refused by default |
| `siteaccess` | the siteaccess that allows mutations | a read-only one answers `DISABLED` |
| `timeoutMs` | higher for uploads and large imports | the timeout covers sending the body |
| `retry.retryMutations` | leave `false` | a mutation that timed out may have run |
| `acceptLanguage` | the editor's language | error messages in that language |
