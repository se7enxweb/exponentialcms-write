# Changelog

## 1.0.3 (2026-12-10)

- Updated: Published from GitHub Actions with npm provenance: the package page on npmjs.com links the commit
  and the workflow run that built this version. The code is the same as in 1.0.2.

## 1.0.2 (2026-12-09)

The first release on npm. The GitHub tag v1.0.0 marks an earlier state of this work and was never published
to npm; everything since the start of the package is listed here.

- Added: Runtime cases (test/runtime/cases.mjs) that send mutations through `@exponentialcms/client` over real HTTP
  in Node.js, Bun, Deno and Cloudflare Workers (workerd): multipart uploads of a `File` and a `Blob`, timeouts,
  `AbortSignal`, error statuses, and proof that a mutation is sent once and never retried; CI runs them on every
  push, and the README says so.
- Updated: The README and docs/errors-and-retries.md state plainly that writes are never retried automatically (a
  mutation is not idempotent) and that the package is online-only, with no offline queue, and what to do on a network
  error: look before sending again, use a `remoteId`, keep unsent input in your own storage.
- Updated: The README follows the common layout of the packages: install, quick start, API reference,
  configuration, errors, runtime compatibility, security, related packages, documentation and contributing; it names
  what the server needs (Exponential 6.0.15 or later with mutations on).
- Updated: The release gates block CI from now on.
- Updated: The license expression is `MIT OR LGPL-2.1-or-later OR GPL-2.0-or-later`, in that order everywhere.
  LICENSING.md explains the choice, the texts are in the root (LICENSE-*) and in LICENSES/ with REUSE.toml, so
  GitHub and npm both detect the licenses.
- Added: CONTRIBUTING.md, and the release workflow: a tag `v<version>` on main publishes the package to npm with
  provenance after the release gates (metadata, license, docs, npm pack contents, publint, Are the types wrong?).
- Updated: The package builds itself when it is installed from its GitHub repository (`prepare`), checked in CI by
  installing it as a git dependency (`npm run test:install`).
- Updated: documentation: a guide per topic (getting started, installation, configuration of every input, authentication
  and permissions, errors and retries, caching, where to write from, languages, testing, security, performance,
  troubleshooting, FAQ, upgrading, maintainers, glossary), deep dives per mutation family and on field formats, an
  API reference generated from TSDoc with an example for every export, and 13 runnable examples against an
  in-memory repository; CI type-checks every code block of the documentation and runs the examples.
- Added: `createWriter()` with `createContent`, `updateContent`, `translateContent`, `publishDraft`, `deleteContent`,
  `moveContent`, `hideContent`, `revealContent`, `addLocation`, `createPreviewToken`, `preview` and `batch`;
  `mutations` and `buildMutation()` for batches; `toFieldInputs()`.
