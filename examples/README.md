# Examples

**What this is.** Runnable programs, one topic each, that cover every public export of `@exponentialcms/write`. Each
writes to the in-memory repository of [`_mock/repository.ts`](_mock/repository.ts) through `@exponentialcms/client`,
asserts what happened, and runs in CI. **When to use it.** Copy the one closest to your need.

Quick example, run them all:

```bash
npm ci && npm run build && npm run examples
```

Run one by its number: `npm run examples -- 06`.

| # | Example | Shows |
|---|---|---|
| 01 | [quickstart](01-quickstart/) | `createWriter`, `createContent`, `ContentPayload`, `DefaultContent` |
| 02 | [field-inputs](02-field-inputs/) | `Fields`, `FieldInput`, `toFieldInputs`, `TEXT` and `HTML` |
| 03 | [drafts-and-preview](03-drafts-and-preview/) | `publish: false`, `createPreviewToken`, `PreviewToken`, `preview`, `publishDraft`, `MutationStatus` |
| 04 | [update-and-translate](04-update-and-translate/) | `updateContent`, `translateContent`, `WriteOptions.select`, typed content |
| 05 | [locations](05-locations/) | `moveContent`, `addLocation`, `hideContent`, `revealContent` |
| 06 | [delete-and-restore](06-delete-and-restore/) | `deleteContent` by node or object, trash or for good, `restoreContent` |
| 07 | [sections-and-states](07-sections-and-states/) | `assignSection` with `scope`, `setObjectStates` |
| 08 | [uploads](08-uploads/) | `uploadImage`, `FieldInput.upload` |
| 09 | [batch](09-batch/) | `batch`, `mutations`, partial failure |
| 10 | [build-mutation](10-build-mutation/) | `buildMutation`, `MutationSpec`, sending with your own options |
| 11 | [errors-and-retries](11-errors-and-retries/) | `FORBIDDEN`, `NOT_FOUND`, `BAD_USER_INPUT`, `DISABLED`, `PENDING`, `CANCELLED`, no retries, `signal` |
| 12 | [custom-executor](12-custom-executor/) | `GraphQLExecutor`, `ExponentialWriter` |
| 13 | [import-by-remote-id](13-import-by-remote-id/) | an import that is safe to run twice |

## The mock repository

`mockRepository(options)` holds a home node (2), the folder *News* (object 58, node 60) and the article *Ten minutes
of mobility* (object 312, node 868), and executes every mutation of the writer, `preview(token:)` and
`content(remoteId:)`. Options switch on an approval workflow (`approvalClasses`), a cancelling one
(`cancelledClasses`), required fields, forbidden parents, a read-only siteaccess and 503 answers. It returns more
fields in `content` than were selected, and does not validate against a schema: a real site does both.

## Using an example against a real site

Drop `fetch: site.fetch`, set `url`, and use a key with `graphql:read` and `graphql:write` whose owner may do what the
example does. Use a **test** site: these examples change content. The ids (2, 58, 60, 312, 868) are the mock's; use
your own.
