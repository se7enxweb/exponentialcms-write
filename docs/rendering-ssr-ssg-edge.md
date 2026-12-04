# Where to write from: servers, builds, the edge, browsers

**What this is.** Where `@exponentialcms/write` belongs in an application (server routes, background jobs, build
steps, edge functions, browsers) and how to set each up safely. **When to use it.** Planning where your writes run.

Quick example, a server route that turns a form post into a draft:

```ts
import { apiKey, createClient } from '@exponentialcms/client';
import { createWriter } from '@exponentialcms/write';

const writer = createWriter(createClient({ url: 'https://cms.example.com', siteaccess: 'edit', auth: apiKey(process.env['EXPONENTIAL_API_KEY'] ?? 'expk_missing') }));

export async function POST(incoming: Request): Promise<Response> {
  const form = await incoming.formData();
  const title = String(form.get('title') ?? '').slice(0, 200);
  if (!title) return new Response('title is required', { status: 400 });
  const draft = await writer.createContent(
    { parentId: 556, classIdentifier: 'ng_article', fields: { title }, publish: false },
    { select: 'id', signal: incoming.signal },
  );
  return Response.json({ id: draft.contentId, version: draft.version }, { status: 201 });
}
```

## Where writes run

| Place | Credentials | Fits |
|---|---|---|
| server route (SSR framework, Express, Fastify, Hono) | a key in the server's environment, or the signed-in user's token | forms, editor actions, webhooks from other systems |
| background job / queue worker / cron | a key per job | imports, sync, scheduled publishing |
| build step (SSG) | rarely needed | writing during a build is unusual; builds read |
| edge function | a key in the platform's secrets | light writes close to users (a vote, a sign-up via a schema extension) |
| browser | **only the visitor's own OAuth token** | a member area where people edit their own content |

## Server rendering frameworks

- Create the writer once per process for a key; per request for a visitor's token
  (`createWriter(client.with({ auth: bearerToken(token) }))`).
- Validate input from forms yourself (length, allowed characters) before it becomes a field value; the server checks
  formats, not your business rules.
- Pass `incoming.signal` so a cancelled request does not leave the writer waiting; remember the mutation may still run
  on the server.
- After a write, use the payload (`select`) to render the confirmation; do not re-read through a cache that may still
  hold the old answer.

## Static builds

A build normally only reads. If a build must write (for example marking imported items), use a separate key and make
the writes idempotent (`remoteId`), because builds are retried.

## The edge

The writer is plain JavaScript and runs wherever `@exponentialcms/client` runs (Workers, edge functions, Deno Deploy).
Uploads need `Blob`/`File` and `FormData`, which edge runtimes have. Keys come from the platform's secret store.
Edge functions have short CPU limits: one mutation or a small batch per invocation.

## Browsers

Only with the signed-in visitor's own OAuth token (`bearerToken`), on a site whose CORS settings allow your origin,
and only when that visitor's roles allow exactly what the page does. Never a personal API key: any visitor could read
it and write with it.
