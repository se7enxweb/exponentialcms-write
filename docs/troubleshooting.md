# Troubleshooting

**What this is.** Symptoms, causes and fixes for writing through `@exponentialcms/write`. **When to use it.** A write
fails or does not do what you expected.

Quick example, first check who you write as and where:

```ts
const who = await client.request<{ currentUser: { name: string; signedInBy: string }; siteaccess: { name: string } }>(
  '{ currentUser { name signedInBy } siteaccess { name } }',
);
console.log(who); // signedInBy must be 'apikey' or 'token' to write
```

## Refused writes

| Symptom | Cause | Fix |
|---|---|---|
| `FORBIDDEN` on every write | anonymous (no `auth`), or the server never saw `Authorization` (Apache without `CGIPassAuth On`) | sign in; check `signedInBy` above |
| `FORBIDDEN` with a key | the key lacks `graphql:write`, or its owner lacks the policy for this class, language, subtree or section | add the scope; check the owner's roles |
| `DISABLED` | mutations are off in this siteaccess | write through the editing siteaccess (`siteaccess` option) |
| `NOT_FOUND` for content you can see in the administration | the key's owner may not read it (different roles), or the id is a node id where an object id is wanted (or the reverse) | check `id` vs `nodeId`; check the owner's read rights |
| `BAD_USER_INPUT` on create | a required field is missing, or a value is not in the datatype's format | [field-formats.md](field-formats.md) |
| `VALIDATION: Cannot query field "assignSection"` | the server is older than kernel 6.0.15 (2026-12-03) | upgrade the server, or do it in the administration |
| `VALIDATION` naming a field in your `select` | a typo, the naming style, or the class lacks it | fix `select`; inline fragments for class fields |

## Writes that do "nothing"

| Symptom | Cause | Fix |
|---|---|---|
| `status: 'PENDING'` and nothing visible | an approval workflow holds it | approve in the administration |
| `status: 'CANCELLED'` | a workflow cancelled it | ask the site's administrators which workflow |
| `status: 'DRAFT'` | `publish: false` was passed | `publishDraft({ id, version })` |
| published, but the front end shows the old content | the front end's cache was not purged yet, or no webhook is set up | wait for the webhook; check `exp:graphql:webhooks --log`; see [caching.md](caching.md) |
| an image field stays empty | the file was sent as a value, not an `upload`, or the executor does not send multipart | use `upload: blob` with `@exponentialcms/client` |

## Errors before sending (`TypeError`)

See the table in [errors-and-retries.md](errors-and-retries.md#errors-of-the-writer-typeerror-nothing-sent): bad
identifiers, formats, uploads, states, selections, empty batches.

## Transport

| Symptom | Cause | Fix |
|---|---|---|
| `ExponentialTimeoutError` on uploads or big batches | the default 30 s per attempt | raise `timeoutMs` on the client |
| a write failed with 503 and was not retried | by design: it may have run | look, then retry ([errors-and-retries.md](errors-and-retries.md#why-mutations-are-not-retried)) |
| `ExponentialRateLimitError` during an import | over 600 requests per minute | batch, pace, retry after `retryAfterMs` |
| a 413 or an HTML error page on upload | PHP's `post_max_size` / `upload_max_filesize`, or a proxy's body limit | raise the server's limits |

## Batches

| Symptom | Cause | Fix |
|---|---|---|
| a batch threw but some changes happened | no transaction across a batch | read `error.data` per alias ([batches.md](batches.md)) |
| `Nothing to write` | `batch([])` | skip empty batches |

## Getting help

Collect the package versions, the request id (`error.requestId`), the codes, the `status` of the payload, and the
output of the "who am I" query above. The site's audit log (`content.graphql.mutation.failed`) has the reason of every
refused mutation by request id.
