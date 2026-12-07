# @exponentialcms/write

[![CI](https://github.com/se7enxweb/exponentialcms-write/actions/workflows/ci.yml/badge.svg)](https://github.com/se7enxweb/exponentialcms-write/actions/workflows/ci.yml) [![License: MIT OR LGPL-2.1-or-later OR GPL-2.0-or-later](https://img.shields.io/badge/license-MIT%20OR%20LGPL--2.1--or--later%20OR%20GPL--2.0--or--later-blue)](LICENSING.md) ![npm: not published yet](https://img.shields.io/badge/npm-not%20published%20yet-lightgrey)

The typed mutations of the GraphQL API of [Exponential](https://github.com/se7enxweb/exponential), the maintained PHP
CMS: create content, write new versions, translate, publish drafts, make preview tokens and read drafts with them,
move, hide, reveal, add locations, change sections and object states, remove to the trash and restore, upload
images, and batches of them in one request.

Every mutation runs the kernel's own operations under the policies of the user the request signs in as, with the
workflows that hang on them: an approval answers `PENDING`, a workflow that cancels answers `CANCELLED`. Nothing here
gets around a permission. No dependencies.

> Status: 1.0.0, not published to npm yet (see [installation](docs/installation.md)).

> New here? The [5-minute Hello World](https://github.com/se7enxweb/create-exponentialcms/blob/main/docs/getting-started.md) runs Exponential 6 in a container and puts a typed query on a page.

## 30-second quick start

```bash
npm install @exponentialcms/write @exponentialcms/client
```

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

## Features

- **Every mutation** of the API as a typed method: `createContent`, `updateContent`, `translateContent`,
  `publishDraft`, `deleteContent`, `restoreContent`, `moveContent`, `addLocation`, `hideContent`, `revealContent`,
  `assignSection`, `setObjectStates`, `uploadImage`, `createPreviewToken`, plus `preview()` to read a draft by token.
- **Fields** as a list of `FieldInput` (value, `TEXT`/`HTML` rich text, file `upload`) or as a plain object.
- **Checked before sending**: identifiers, formats, uploads, states, selections, `id` xor `nodeId`.
- **Values only in typed variables**, never in the document.
- **Never retried** by the client: every call is marked as a mutation.
- **Batches**: several mutations in one request, with aliases, and the partial answers when one fails.
- **Your own selection** of the answer (`select`), typed with a type parameter.
- **`buildMutation()` and `MutationSpec`** for mutations of schema extensions and custom request options.
- **Any client**: needs only a `request()` method (`GraphQLExecutor`).

## Compatibility

| | Supported | Tested in CI |
|---|---|---|
| Node.js | 20, 22, 24 | yes |
| Bun, Deno 2, Workers, edge functions, browsers (with a visitor's token) | current | no |
| TypeScript | 5.x (built with 5.9) | yes |
| Module formats | ESM and CommonJS, typed | yes |
| `@exponentialcms/client` | 1.x (any `GraphQLExecutor` works) | yes (examples) |
| Exponential | 6.0+ with mutations on; `assignSection`, `setObjectStates`, `restoreContent` need kernel 6.0.15 (from 2026-12-03) | no |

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
| [Errors and retries](docs/errors-and-retries.md) | codes, statuses, partial batches |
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

## Not yet

Emptying the trash and `uploadFromUrl` have no method here (send the latter with a `MutationSpec` of your own).

## Development

```bash
npm ci
npm run lint && npm run typecheck && npm test && npm run build && npm run docs:check && npm run examples
```

See [docs/maintainers.md](docs/maintainers.md).

## License

Available under the MIT License, the GNU Lesser General Public License v2.1 or later, or the GNU General Public
License v2.0 or later, at your choice: `MIT OR LGPL-2.1-or-later OR GPL-2.0-or-later`.

Copyright (c) 2026 7x (se7enx.com); Copyright (C) Exponential Foundation and 7x. See [LICENSING.md](LICENSING.md)
and the license texts [LICENSE-MIT](LICENSE-MIT), [LICENSE-LGPL-2.1-or-later](LICENSE-LGPL-2.1-or-later) and
[LICENSE-GPL-2.0-or-later](LICENSE-GPL-2.0-or-later).
