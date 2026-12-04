# Changelog

## 1.0.0 (not released yet)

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
