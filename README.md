# @exponentialcms/write

[![CI](https://github.com/se7enxweb/exponentialcms-write/actions/workflows/ci.yml/badge.svg)](https://github.com/se7enxweb/exponentialcms-write/actions/workflows/ci.yml) [![License: MIT OR LGPL-2.1-or-later OR GPL-2.0-or-later](https://img.shields.io/badge/license-MIT%20OR%20LGPL--2.1--or--later%20OR%20GPL--2.0--or--later-blue)](LICENSING.md)

The typed mutations of the GraphQL API of [Exponential](https://github.com/se7enxweb/exponential), the maintained PHP
CMS: create content, write new versions, translate, publish drafts, make preview tokens and read drafts with them,
move, hide, reveal, add locations, change sections and object states, remove to the trash and restore, upload
images, and batches of them in one request.

Every mutation runs the kernel's own operations under the policies of the user the request signs in as, with the
workflows that hang on them: an approval answers `PENDING`, a workflow that cancels answers `CANCELLED`. Nothing here
gets around a permission. No dependencies. For developers of imports, editor tools, form handlers and back-office
jobs that write to an Exponential site. Writes are sent once and never retried automatically, and the package is
online-only: there is no offline queue.

> New here? The [5-minute Hello World](https://github.com/se7enxweb/create-exponentialcms/blob/main/docs/getting-started.md) runs Exponential 6 in a container and puts a typed query on a page.

## Install

> Not on npm yet: until the first release, install from GitHub with
> `npm i github:se7enxweb/exponentialcms-write github:se7enxweb/exponentialcms-client`
> (see [installation](docs/installation.md)).

```bash
npm i @exponentialcms/write @exponentialcms/client
```

No dependencies and no peer dependencies: the writer needs only an object with a `request()` method
(`GraphQLExecutor`). `@exponentialcms/client` 1.x is the one it is built and tested with.

The server needs Exponential 6.0.15 or later (main) with the GraphQL API switched on in the siteaccess
(`./console exp:graphql:enable --siteaccess=site --apply`) and mutations allowed there (`MutationsEnabled`, on by
default; a read-only siteaccess answers `DISABLED`), and a user or key that may write (`graphql:write`).

## Quick start

```ts
import { apiKey, createClient } from '@exponentialcms/client';
import { createWriter } from '@exponentialcms/write';

// a server: a personal API key with graphql:read and graphql:write
const writer = createWriter(createClient({
  url: 'https://www.example.com',
  siteaccess: 'site',
  auth: apiKey(process.env['EXPONENTIAL_API_KEY'] ?? 'expk_missing'),
}));

const draft = await writer.createContent({
  parentId: 556,
  classIdentifier: 'ng_article',
  fields: [
    { identifier: 'title', value: 'Ten minutes of mobility' },
    { identifier: 'intro', value: 'Stand up.\n\nStretch.', format: 'TEXT' },
  ],
  publish: false,                                   // leave a draft
});
const { token } = await writer.createPreviewToken({ id: draft.contentId ?? 0, version: draft.version ?? 1, ttl: 600 });
const preview = await writer.preview(token, 'name ... on ng_article { intro { html } }'); // also without signing in
const published = await writer.publishDraft({ id: draft.contentId ?? 0, version: draft.version ?? 1 });
console.log(published.status); // 'PUBLISHED', or 'PENDING' when an approval workflow holds it
```

No site at hand? `npm run build && npm run examples` runs 13 examples against an in-memory repository.

What it does:

- **Every mutation** of the API as a typed method: `createContent`, `updateContent`, `translateContent`,
  `publishDraft`, `deleteContent`, `restoreContent`, `moveContent`, `addLocation`, `hideContent`, `revealContent`,
  `assignSection`, `setObjectStates`, `uploadImage`, `createPreviewToken`, plus `preview()` to read a draft by token.
- **Fields** as a list of `FieldInput` (value, `TEXT`/`HTML` rich text, file `upload`) or as a plain object.
- **Checked before sending**: identifiers, formats, uploads, states, selections, `id` xor `nodeId`.
- **Values only in typed variables**, never in the document.
- **Batches**: several mutations in one request, with aliases, and the partial answers when one fails.
- **Your own selection** of the answer (`select`), typed with a type parameter.
- **`buildMutation()` and `MutationSpec`** for mutations of schema extensions and custom request options.

Not here: emptying the trash, and `uploadFromUrl` (send the latter with a `MutationSpec` of your own).

## Writes are never retried, and there is no offline queue

- **Never retried automatically.** A mutation is not idempotent: a request that timed out or lost its connection
  may have run, and sending it again could create a second object, publish twice or move twice. The writer marks
  every call `mutation: true`, so `@exponentialcms/client` sends it exactly once whatever the failure. Only
  `preview()`, a query, may be retried by the client.
- **Online only.** The writer sends a mutation when you call it and keeps nothing: no offline queue, no local store,
  no background resend. When the network is down, the call rejects (`ExponentialNetworkError`,
  `ExponentialTimeoutError`).
- **What to do on a network error:** find out whether it ran before sending it again (query `content(remoteId:)`
  or the current version), give created content a `remoteId` from your own id so a second attempt can update
  instead of duplicating, and keep unsent input in your own storage (IndexedDB, a table, a job queue) until it is
  sent. See [docs/errors-and-retries.md](docs/errors-and-retries.md#online-only-no-offline-queue).

## API reference

Every export, with its signature and an example, is in **[docs/api-reference.md](docs/api-reference.md)** (generated
from the TSDoc of the source by `npm run docs:api`). The main exports:

| Export | What it is |
|---|---|
| `createWriter(executor)`, `ExponentialWriter` | the writer: one typed method per mutation, `batch()`, `preview()` |
| `mutations` | every mutation as a `MutationSpec`, for `batch()` and `buildMutation()` |
| `buildMutation(specs, operationName?)` | one GraphQL document with variables from a list of specs |
| `toFieldInputs(fields)` | a plain object or a list of fields as checked `FieldInput`s |
| `GraphQLExecutor`, `FieldInput`, `Fields`, `ContentPayload`, `MutationStatus`, `PreviewToken`, `WriteOptions`, `MutationSpec` | the types |

## Configuration

The writer has no configuration of its own: sign-in, siteaccess, timeouts and headers are the client's
(see [the client's configuration](https://github.com/se7enxweb/exponentialcms-client/blob/main/docs/configuration.md)).
Each call takes `WriteOptions`; the inputs of every mutation are in [docs/configuration.md](docs/configuration.md).

| Option | Type | Default | Meaning |
|---|---|---|---|
| `select` | `string` | `id name url` | the fields of the content in the answer, without outer braces; `''` asks for no content |
| `signal` | `AbortSignal` | none | cancels the request (the mutation may still have run if it had left) |
| `publish` (create, update, translate) | `boolean` | `true` | `false` leaves a draft |
| `language` (create, update) | `string` | the siteaccess's | a language code such as `eng-US` |
| `remoteId` (create) | `string` | the server makes one | your own id for the object, to find it again |

## Errors

The writer throws only `TypeError`, before anything is sent; everything else comes from the client. Statuses such as
`PENDING` and `CANCELLED` are answers, not errors. Details: [docs/errors-and-retries.md](docs/errors-and-retries.md).

| Error | From | When | Did it run? |
|---|---|---|---|
| `TypeError` | the writer | the input cannot be a valid mutation (`Not an attribute identifier`, `Not a field format`, `deleteContent takes exactly one of id and nodeId`, `Nothing to write` ...) | no, nothing was sent |
| `ExponentialGraphQLError` | the client | the server answered errors: `FORBIDDEN`, `NOT_FOUND`, `BAD_USER_INPUT`, `DISABLED`, `VALIDATION` ...; a batch carries the partial answers in `error.data` | no, or partly in a batch |
| `ExponentialRateLimitError` | the client | HTTP 429 | no: wait `retryAfterMs` and send again |
| `ExponentialHttpError` | the client | another HTTP status (502, 503, 504 ...) | unknown: look before sending again |
| `ExponentialNetworkError`, `ExponentialTimeoutError`, `ExponentialAbortError` | the client | no answer, too slow, or your signal | unknown: look before sending again |

## Runtime compatibility

| Runtime | Supported | Tested in CI |
|---|---|---|
| Node.js 20, 22, 24 | yes | yes (unit tests, examples, docs) |
| Bun | yes (current) | yes (runtime cases: mutations, multipart uploads, timeouts, aborts) |
| Deno 2 | yes | yes (runtime cases) |
| Cloudflare Workers (workerd) | yes | yes (runtime cases) |
| Vercel and Netlify edge functions, Deno Deploy | yes | not tested in CI (standard Web APIs only, as in workerd and Deno) |
| Browsers (current) | only with a visitor's own OAuth token | not tested in CI (standard Web APIs only) |
| TypeScript | 5.x (built with 5.9) | yes |
| Module formats | ESM and CommonJS, typed | yes (publint, Are the types wrong?) |
| `@exponentialcms/client` | 1.x (any `GraphQLExecutor` works) | yes (examples, runtime cases) |
| Exponential | 6.0.15 or later (main), mutations on | not tested in CI (the examples use an in-memory repository) |

## Security

- A key that may write (`graphql:write`) belongs on a server only: a back-office job, an import, a form handler's
  route. Never put it in a browser bundle or a public environment variable (`NEXT_PUBLIC_*`, `VITE_*`).
- In a browser, write only with the visitor's own OAuth token, so the visitor's own policies apply.
- Every mutation runs under the policies and workflows of the user it signs in as; give an import its own key and
  user with the least rights it needs. Mutations are audited with the key that ran them.
- Values go into typed variables, never into the document; `select` is code: never build it from input.
- Preview tokens show unpublished drafts to whoever holds them: short `ttl`, never in logs or public URLs that are
  indexed.

The full model: [docs/security.md](docs/security.md).

## Related packages

- [@exponentialcms/client](https://github.com/se7enxweb/exponentialcms-client): sends the mutations, signs in, and
  throws the typed errors.
- [@exponentialcms/datatypes](https://github.com/se7enxweb/exponentialcms-datatypes): field values of every datatype
  as write inputs.
- [@exponentialcms/query](https://github.com/se7enxweb/exponentialcms-query): read content back (`content(remoteId:)`
  before writing again).
- [@exponentialcms/richtext](https://github.com/se7enxweb/exponentialcms-richtext): rich text for `TEXT`/`HTML` fields.
- [@exponentialcms/codegen](https://github.com/se7enxweb/exponentialcms-codegen): types for your content classes.

## Documentation

Start at **[docs/README.md](docs/README.md)**: reading paths for beginners, framework developers, operations and
maintainers.

| | |
|---|---|
| [Getting started](docs/getting-started.md) | the first hour |
| [Installation](docs/installation.md) | package managers, runtimes |
| [Configuration](docs/configuration.md) | every option and input |
| [API reference](docs/api-reference.md) | every export, generated from the source |
| [Authentication and permissions](docs/authentication.md) | keys, tokens, policies, workflows |
| [Errors and retries](docs/errors-and-retries.md) | codes, statuses, partial batches, no retries, no offline queue |
| [Caching](docs/caching.md) | events and purges |
| [Where to write from](docs/rendering-ssr-ssg-edge.md) | servers, jobs, edge, browsers |
| [Languages](docs/i18n.md) | translations |
| [Testing](docs/testing.md) | the mock repository |
| [Security](docs/security.md), [Performance](docs/performance.md) | production |
| [Field formats](docs/field-formats.md), [Creating and updating](docs/creating-and-updating.md), [Drafts and previews](docs/drafts-and-previews.md), [Locations and removal](docs/locations-and-removal.md), [Sections and states](docs/sections-and-states.md), [Uploads](docs/uploads.md), [Batches](docs/batches.md) | deep dives |
| [Exponential background](docs/exponential-background.md) | the server |
| [Troubleshooting](docs/troubleshooting.md), [FAQ](docs/faq.md), [Glossary](docs/glossary.md) | help |
| [Upgrading](docs/upgrading.md), [Maintainers](docs/maintainers.md) | policy and development |
| [Examples](examples/README.md) | 13 runnable programs |

Exponential itself: [doc.exponential.earth](https://doc.exponential.earth/) and
[github.com/se7enxweb/exponential](https://github.com/se7enxweb/exponential).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). In short:

```bash
npm ci
npm run lint && npm run typecheck && npm test && npm run build && npm run docs:check && npm run examples
```

## License

Available under the MIT License, the GNU Lesser General Public License v2.1 or later, or the GNU General Public
License v2.0 or later, at your choice: `MIT OR LGPL-2.1-or-later OR GPL-2.0-or-later`.

Copyright (c) 2026 7x (se7enx.com); Copyright (C) Exponential Foundation and 7x. See [LICENSING.md](LICENSING.md)
and the license texts [LICENSE-MIT](LICENSE-MIT), [LICENSE-LGPL-2.1-or-later](LICENSE-LGPL-2.1-or-later) and
[LICENSE-GPL-2.0-or-later](LICENSE-GPL-2.0-or-later).
