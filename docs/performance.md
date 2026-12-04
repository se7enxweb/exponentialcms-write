# Performance

**What this is.** What writing costs on the server, how to write many items efficiently, and the limits to stay
within. **When to use it.** Imports, sync jobs, bulk changes.

Quick example, a bulk change in batches of 20 mutations per request:

```ts
import { mutations, type MutationSpec } from '@exponentialcms/write';

const nodeIds = [868, 869, 870 /* ... */];
const specs: MutationSpec[] = nodeIds.map((nodeId) => mutations.hideContent({ nodeId }, ''));
for (let i = 0; i < specs.length; i += 20) {
  await writer.batch(specs.slice(i, i + 20));
}
```

## What a write costs

A mutation runs the kernel's full operation: permission checks, a new version, the publish operation with its
workflows, the URL aliases, the search index, view cache clearing, the audit log and the event journal. That is far
more than a query: plan in tens to hundreds of milliseconds per publish, depending on the site, not in milliseconds.

## Bulk writes

| Technique | Effect |
|---|---|
| `batch()` several mutations per request | saves the HTTP round trip and request start-up per mutation; the server still runs each operation |
| `select: ''` | the server does not read the content back for the answer |
| sequential requests, not parallel | publishes serialize on the database anyway; parallel requests mostly add lock waits and rate-limit hits |
| `publish: false`, then publish what changed | skips publishing items that are unchanged |
| compare before writing | an update of an unchanged item still makes a version, events and cache purges |
| an import window | many publishes purge caches and fire webhooks; run big imports when traffic is low |

Keep batches moderate (10 to 50): one failure leaves a partial batch to sort out, and a very large request holds one
PHP process for a long time.

## Limits

| Limit | Default | Effect |
|---|---|---|
| `RateLimit` per key or user | 600 requests / 60 s | `ExponentialRateLimitError` with `retryAfterMs` |
| `MaxQueryLength` | 100 000 bytes | a huge batch document is refused: split it |
| `MaxUploadSize` | 32 MiB | larger files are refused |
| the client's `timeoutMs` | 30 s | raise it for uploads and big batches |
| PHP's `max_execution_time` on the server | site's choice | a very long batch can be cut off |

A batch counts as one request against the rate limit.

## Uploads

The request body is the file: time scales with size and bandwidth. Raise `timeoutMs`, upload sequentially, and prefer
the server's `uploadFromUrl` (not wrapped by this package) for files the server can fetch itself from an allowed host.

## Measuring

Use the client's `middleware` (`onResponse` gives `durationMs`) to time each write, and the server's audit log to see
what each request did.
