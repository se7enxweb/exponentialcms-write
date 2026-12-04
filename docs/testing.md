# Testing with the mock

**What this is.** How to test code that writes through `@exponentialcms/write` without touching a site: a test double
executor, the in-memory repository of the examples, simulating workflows and failures, and contract tests on a test
site. **When to use it.** Unit tests, CI, and trying the package.

Quick example, a test double in a few lines:

```ts
import { createWriter, type GraphQLExecutor } from '@exponentialcms/write';

const sent: string[] = [];
const executor: GraphQLExecutor = {
  async request<TData>(query: string): Promise<TData> {
    sent.push(query);
    return { m0: { status: 'DONE', contentId: 1, nodeId: 2, version: null, content: null } } as TData;
  },
};
const testWriter = createWriter(executor);
await testWriter.hideContent({ nodeId: 2 });
// sent[0] starts with 'mutation ExponentialWrite($m0_nodeId: Int!)'
```

## Three levels

| Level | Use | Catches |
|---|---|---|
| a test double `GraphQLExecutor` | unit tests of your code around the writer | wrong inputs, wrong handling of statuses |
| the mock repository + `@exponentialcms/client` | integration tests, examples | the whole path: documents, variables, multipart uploads, errors, statuses |
| a contract test on a test site | before releases | schema, policies, workflows, formats the mock does not know |

## The mock repository

[`examples/_mock/repository.ts`](../examples/_mock/repository.ts) (copy it into your tests) holds a small tree
(home 2, folder *News* 58/60, article 312/868) and executes every mutation of the writer, `preview(token:)` and
`content(remoteId:)`:

```ts
import { apiKey, createClient } from '@exponentialcms/client';
import { createWriter } from '@exponentialcms/write';
import { mockRepository } from '../examples/_mock/repository.js';

const site = mockRepository({ approvalClasses: ['ng_article'], requiredFields: { ng_article: ['title'] } });
const testWriter = createWriter(createClient({ url: 'https://test.invalid', auth: apiKey('expk_test'), fetch: site.fetch }));
const result = await testWriter.updateContent({ id: 312, fields: { title: 'x' } });
// result.status === 'PENDING'; site.objects.get(312) shows the stored versions
```

| Option | Simulates |
|---|---|
| `approvalClasses` | an approval workflow: publishes answer `PENDING` |
| `cancelledClasses` | a cancelling workflow: `CANCELLED` |
| `requiredFields` | required attributes: `BAD_USER_INPUT` |
| `forbiddenParents` | policies: `FORBIDDEN` below those nodes |
| `readOnly` | `MutationsEnabled=disabled`: `DISABLED` |
| `unavailable: n` | the first `n` requests answer 503 |
| (no `Authorization`) | anonymous: `FORBIDDEN` |

It records every request (`site.requests`), the stored objects (`site.objects`), nodes (`site.nodes`) and uploads
(`site.uploads`), so a test can assert both what was sent and what changed.

Limits: no schema validation (a typo in `select` passes), `content` holds more fields than selected, policies are only
what the options say, and statuses for edge cases (removing one of several locations) are the mock's choice.

## Asserting documents

The writer's documents are deterministic (`ExponentialWrite`, aliases `m0` ..., variables `m0_<arg>`). Assert on
variables rather than the exact document text in your own tests: the shape of the document is not part of the
public API and may change in a minor version.

## Contract tests

Run a few writes against a **test** site in CI (never production): create below a scratch folder, update, preview,
publish, move, trash, restore, delete for good. They catch schema changes, policy set-ups and workflows the mock
cannot know. Use a key that may write only below the scratch folder.
