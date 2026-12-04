# Security

**What this is.** The security model of writing through `@exponentialcms/write`: where trust lives, what the package
checks, and what you must do with keys, input from users, HTML, uploads and preview tokens. **When to use it.** Before
production, and in every review of code that writes.

Quick example, the safe shape of a form handler:

```ts
// 1. the key stays on the server; 2. user input becomes field values, never query text; 3. limit what you accept
export async function POST(incoming: Request): Promise<Response> {
  const form = await incoming.formData();
  const title = String(form.get('title') ?? '').trim().slice(0, 200);
  if (!/^[\p{L}\p{N} .,!?'-]+$/u.test(title)) return new Response('invalid title', { status: 400 });
  await writer.createContent({ parentId: 556, classIdentifier: 'ng_article', fields: { title }, publish: false }, { select: '' });
  return new Response(null, { status: 204 });
}
```

## Where trust lives

The **server** enforces every rule: the user's policies, hidden classes and fields, workflows, the audit log. The
writer is a convenience that builds requests; it cannot widen what a user may do, and a bug in it cannot either. Your
application's security rests on **which credentials** reach the writer.

## What the package does

| Risk | What it does |
|---|---|
| user input injected into the document | every value goes into a typed **variable**; the document contains only names the writer builds |
| a broken or hostile `select` | brace balance is checked; it is still GraphQL you control: never build `select` from user input |
| wrong field identifiers | only letters, digits, `_`, `-` pass |
| a path or URL passed as a file | only `Blob`/`File` pass as uploads; the server's `Upload` scalar refuses strings too |
| a mutation sent twice after a timeout | marked as mutation: the client never retries it by default |
| a batch half-done | documented; the error carries what was done |

## What you must do

### Credentials

- A key that may write never leaves the server: not in a browser, a mobile app, `NEXT_PUBLIC_*`/`VITE_*` variables, a
  repository or a log.
- One key per integration, owned by a user whose roles allow exactly what it writes (a subtree, some classes), limited
  to one siteaccess.
- Visitors who write their own content use their own OAuth tokens; never proxy their writes through an editor's key.

### Input from users

- Validate and limit every value before it becomes a field (length, characters, allowed options).
- Never build `select`, class identifiers or field identifiers from user input; take them from your code.
- For rich text, `format: 'HTML'` accepts simple HTML and drops what the server does not know. Still sanitize HTML
  from untrusted users, or use `format: 'TEXT'` for their input.
- Ids from users (`id`, `nodeId`, `parentId`) are fine: the server checks the user's rights on them. Do not rely on
  hiding ids.

### Uploads

- Limit size and type before sending; the server enforces `MaxUploadSize` and its upload checks (a virus scanner),
  but rejecting early saves bandwidth.
- Do not trust `File.type` or the file name from a browser.

### Preview tokens

A token reads one version **without signing in** until it expires. Send it only to the editor, keep `ttl` short, do
not log it, and never put it in a public cache. The front end's preview route keeps it in an `HttpOnly` cookie.

### Logs

The server's audit log records field identifiers, never values. Do the same in your logs: log `contentId`, `status`
and the request id, not field values (they may hold personal data).

## Reporting a vulnerability

Report security problems privately to the maintainers (the repository's security policy on GitHub, or
info@se7enx.com), not in a public issue.
