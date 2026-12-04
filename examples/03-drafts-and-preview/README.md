# 03: Drafts and preview tokens

**Shows:** `publish: false`, `createPreviewToken()`, `PreviewToken`, `preview()`, `publishDraft()`,
`MutationStatus`.

```bash
npm run build && npm run examples -- 03
```

The editorial flow of a headless front end:

1. write a draft (`createContent` or `updateContent` with `publish: false`): status `DRAFT` and its `version`;
2. make a token for that version (`createPreviewToken`, `ttl` seconds; the server's default is 3600 and it caps the
   value at `MaxPreviewTokenTtl`);
3. the front end's preview route (`createPreviewHandler` of `@exponentialcms/client`) keeps the token in a cookie;
   pages read the draft with `preview(token:)`, without signing in;
4. publish the version (`publishDraft`).

A token is signed with the site's secret key and needs no table. It stops working when it expires, when it was
changed, or when the secret key is rotated (`FORBIDDEN`). Anybody holding it can read that version until then: send
it only to the editor.
