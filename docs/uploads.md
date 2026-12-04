# Uploads (deep dive)

**What this is.** Writing files: `uploadImage` for a new image object, and `upload` in a `FieldInput` for the file field
of any class; how files travel, what the server checks, and how to read files in each runtime. **When to use it.**
Media imports, editor tools, user uploads.

Quick example:

```ts
const file = new File([await (await fetch('https://example.com/photo.jpg')).arrayBuffer()], 'photo.jpg', { type: 'image/jpeg' });
const image = await writer.uploadImage({ parentId: 51, file, alt: 'The harbour at dawn' });
console.log(image.status, image.contentId);
```

## Two ways

| Way | Creates | Use for |
|---|---|---|
| `uploadImage({ parentId, file, ... })` | a new object of the image class | media libraries, galleries |
| `{ identifier: 'file', upload: blob }` in `createContent` / `updateContent` | the file field of any class (`ezimage`, `ezbinaryfile`, `ezmedia`) | an article's image, a download object |

## How files travel

The writer puts the `Blob` into the variables (`m0_file`, or `m0_fields[n].upload`). `@exponentialcms/client` finds it
and sends the request as `multipart/form-data` by the GraphQL multipart request specification: `operations` (the JSON
with the file replaced by `null`), `map`, and the file part. Without `@exponentialcms/client`, your executor must do
the same.

## `uploadImage` options

| Option | Default | |
|---|---|---|
| `parentId` | (required) | where the image object goes |
| `file` | (required) | `Blob` or `File`; anything else throws `TypeError` before sending |
| `name` | the server's choice | the object's name |
| `alt` | none | alternative text (set it: accessibility) |
| `classIdentifier`, `fieldIdentifier`, `nameIdentifier` | the server's image class and fields | a class of your own |
| `language` | the siteaccess's | |
| `publish` | `true` | `false` leaves a draft |

## What the server checks

- size: `MaxUploadSize` (32 MiB by default); PHP's `upload_max_filesize` and `post_max_size` may stop a request earlier
  (the request then fails before GraphQL sees it);
- completeness: a file PHP did not receive whole is refused;
- every check of `UploadCheckList[]` (a virus scanner, a type filter): the first that gives a reason refuses the file;
  a configured check that is missing refuses every file;
- the stored name keeps only letters, digits, `-`, `_` and `.`;
- the image aliases are made as for an upload in the administration.

## Reading files

| Runtime | |
|---|---|
| Node 20+ | `await fs.openAsBlob(path, { type })` (streams from disk), or `new Blob([await fs.promises.readFile(path)])` |
| Browsers | the `File` of an `<input type="file">` |
| Fetching a URL | `new Blob([await (await fetch(url)).arrayBuffer()], { type })` |
| Workers / edge | `await request.formData()` gives `File` objects |

```ts
import { openAsBlob } from 'node:fs';

const pdf = await openAsBlob('./prices.pdf', { type: 'application/pdf' });
await writer.createContent({
  parentId: 51,
  classIdentifier: 'file',
  fields: [{ identifier: 'name', value: 'Price list' }, { identifier: 'file', upload: pdf }],
});
```

## Edge cases and limits

- A file name comes from `File.name`; a plain `Blob` is sent as `upload-<n>`. Use `File` to keep names.
- Uploads are mutations: never retried. On a timeout, check whether the object exists before uploading again.
- Raise the client's `timeoutMs` for large files on slow links.
- Uploading from a URL the server can reach (`uploadFromUrl`, hosts of `UploadFromUrlHostList[]`) is a server
  mutation this package does not wrap; send it with `buildMutation` and a `MutationSpec` of your own.
