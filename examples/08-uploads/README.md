# 08: Uploads

**Shows:** `uploadImage()` with every option, `FieldInput.upload` in `createContent`.

```bash
npm run build && npm run examples -- 08
```

- The file is a `Blob` or `File`. `@exponentialcms/client` sees it in the variables and sends the request as
  `multipart/form-data` (the GraphQL multipart request specification). A string (a path, a URL) is refused by the
  writer before sending, and by the server's `Upload` scalar.
- `uploadImage` options: `name` (default: the server derives it), `alt`, `classIdentifier`, `fieldIdentifier`,
  `nameIdentifier` (another image class and its fields), `language`, `publish`.
- The server checks `MaxUploadSize` (32 MiB by default), PHP's upload limits and every check of `UploadCheckList[]`
  (a virus scanner) before storing.
- In Node 20+: `const file = await fs.openAsBlob('./harbour.png', { type: 'image/png' })`.
- An executor other than `@exponentialcms/client` must send multipart requests itself.
