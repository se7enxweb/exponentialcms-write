# Documentation of @exponentialcms/write

**What this is.** The map of every page about `@exponentialcms/write`, the typed mutations of Exponential's GraphQL
API, with reading paths for each kind of reader. **When to use it.** Start here.

Quick example:

```ts
import { createWriter } from '@exponentialcms/write';

const w = createWriter(client); // a client of @exponentialcms/client that signs in with a key allowed to write
await w.createContent({ parentId: 2, classIdentifier: 'folder', fields: { name: 'News' } });
```

## Start here

| You are | Read, in this order |
|---|---|
| **new to writing content from code** | [getting-started.md](getting-started.md), [exponential-background.md](exponential-background.md), [field-formats.md](field-formats.md), [examples 01 to 04](../examples/README.md), [glossary.md](glossary.md) |
| **a framework developer** (forms, editor tools, previews) | [rendering-ssr-ssg-edge.md](rendering-ssr-ssg-edge.md), [drafts-and-previews.md](drafts-and-previews.md), [authentication.md](authentication.md), [errors-and-retries.md](errors-and-retries.md), [caching.md](caching.md), [testing.md](testing.md) |
| **operations** (imports, keys, the CMS side) | [authentication.md](authentication.md), [security.md](security.md), [performance.md](performance.md), [batches.md](batches.md), [troubleshooting.md](troubleshooting.md) |
| **a maintainer** of this package | [maintainers.md](maintainers.md), [api-reference.md](api-reference.md), [upgrading.md](upgrading.md), [testing.md](testing.md) |

## All pages

### Guides

| Page | What it covers |
|---|---|
| [getting-started.md](getting-started.md) | the first hour, step by step |
| [installation.md](installation.md) | npm, pnpm, Yarn, Bun, Deno; runtimes; module formats |
| [configuration.md](configuration.md) | every option and every mutation input, with type, default and example |
| [authentication.md](authentication.md) | keys and tokens that may write, policies per mutation, workflows, the audit log |
| [errors-and-retries.md](errors-and-retries.md) | writer errors, server codes, statuses, partial batches, why no retries |
| [caching.md](caching.md) | the events each mutation emits and what front ends purge |
| [rendering-ssr-ssg-edge.md](rendering-ssr-ssg-edge.md) | where writes run: servers, jobs, edge, browsers |
| [i18n.md](i18n.md) | languages of new objects, translations, messages |
| [testing.md](testing.md) | test doubles, the mock repository, contract tests |
| [security.md](security.md) | the model, what the package checks, what you must do |
| [performance.md](performance.md) | costs, bulk writes, limits |

### Deep dives

| Page | What it covers |
|---|---|
| [creating-and-updating.md](creating-and-updating.md) | `createContent`, `updateContent`, `translateContent`, selections |
| [field-formats.md](field-formats.md) | the string format of every datatype, rich text, files |
| [drafts-and-previews.md](drafts-and-previews.md) | versions, drafts, preview tokens, publishing, approval |
| [locations-and-removal.md](locations-and-removal.md) | move, add location, hide, reveal, delete, trash, restore |
| [sections-and-states.md](sections-and-states.md) | `assignSection`, `setObjectStates` |
| [uploads.md](uploads.md) | `uploadImage`, file fields, server checks |
| [batches.md](batches.md) | `batch`, `mutations`, `buildMutation`, custom specs |
| [permissions.md](permissions.md) | the short version of who may write |

### Reference

| Page | What it covers |
|---|---|
| [api-reference.md](api-reference.md) | every export, generated from the source's TSDoc |
| [exponential-background.md](exponential-background.md) | the server: end point, keys, siteaccesses, content model, datatypes, cache tags, events, webhooks |
| [glossary.md](glossary.md) | the terms these pages use |
| [troubleshooting.md](troubleshooting.md) | symptom, cause, fix |
| [faq.md](faq.md) | short answers |
| [upgrading.md](upgrading.md) | versions, deprecation policy, upgrading |
| [maintainers.md](maintainers.md) | architecture, build, CI, adding mutations, releasing |

## Conventions

Every TypeScript block is compiled in CI against the built package. Short blocks use the ambient names `client` (a
client that may write), `writer`, `request` and `url` from `scripts/doc-globals.d.ts`. Ids such as 2, 60, 312 and 868
are examples; use your site's.
