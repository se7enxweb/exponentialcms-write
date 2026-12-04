# 04: Updates, translations and selections

**Shows:** `updateContent()`, `translateContent()`, `WriteOptions.select`, `ContentPayload<T>` with your own content
type, `select: ''`.

```bash
npm run build && npm run examples -- 04
```

- `updateContent` writes a **new version** with the fields you give; every other field keeps its value.
- `translateContent` adds a version in another language, copied from the main language, with your fields over it.
  `fields` is optional.
- `language` on `updateContent` writes that translation; without it the server writes the object's main language
  (the mock: `eng-US`).
- `select` is the GraphQL selection of `content` (without the outer braces). Default `id name url`. An empty string
  asks for no content. Braces must balance, or the writer throws `TypeError` before sending.
- Use inline fragments (`... on ng_article { title }`) for fields of a class; the type parameter
  (`updateContent<Article>`) types the answer, but it does not check the selection: keep them in step, or generate
  both with `@exponentialcms/codegen`.
