# Creating, updating and translating (deep dive)

**What this is.** The content-writing mutations in detail: `createContent`, `updateContent`, `translateContent`, their
inputs, versions, selections and typed answers. **When to use it.** Any code that writes field values.

Quick example:

```ts
const created = await writer.createContent({ parentId: 60, classIdentifier: 'ng_article', fields: { title: 'Hello' }, remoteId: 'import:hello' });
const updated = await writer.updateContent({ id: created.contentId ?? 0, fields: { title: 'Hello again' } });
const german = await writer.translateContent({ id: created.contentId ?? 0, language: 'ger-DE', fields: { title: 'Hallo' } });
```

## createContent

Creates an object of `classIdentifier` below the location `parentId`, writes `fields` into version 1 in `language`, and
publishes it (`publish: false` leaves a draft). A new object needs every **required** field (`BAD_USER_INPUT`
otherwise). `remoteId` sets a stable external id; use it for imports so you can find the object again with
`content(remoteId:)`.

## updateContent

Writes a **new version** with the given fields; every other field keeps its value. `language` chooses the
translation; `publish: false` leaves a draft. `fields: {}` makes a new version with nothing changed (it still
publishes, emits events and purges caches: avoid it).

## translateContent

Adds a version in `language`, copied from the main language, with `fields` written over it. Use it for the first
version of a translation; later edits of that translation are `updateContent({ language })`.

## Selections and typed answers

`content` in the answer has `id name url` by default. Ask for what you need, with inline fragments for class fields,
and type it:

```ts
interface Article { id: number; title: string; mainLocation: { id: number } | null }
const payload = await writer.updateContent<Article>(
  { id: 312, fields: { title: 'x' } },
  { select: 'id mainLocation { id } ... on ng_article { title }' },
);
payload.content?.mainLocation?.id;
```

The type parameter does not check the selection: keep them together, or generate both with `@exponentialcms/codegen`.
`select: ''` asks for no content (cheapest).

`content` is the content **as the user may now read it**: a draft's version for a draft, `null` when the user cannot
read the result (for example after hiding it from themselves).

## Edge cases

- `parentId` the user may not create below: `FORBIDDEN`; a `parentId` that does not exist or is not readable:
  `NOT_FOUND`.
- A class the schema does not show (user accounts, `ExcludedClassList[]`) is never written.
- Fields the schema hides are never written; their identifiers are refused.
- Writing in a language the siteaccess does not have is the server's to judge; check `language` in the answer.
- An approval workflow answers `PENDING`: nothing is published yet.
