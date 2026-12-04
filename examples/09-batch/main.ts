// Several mutations in one request, and what happens when one of them fails.
import assert from 'node:assert/strict';
import { apiKey, createClient, ExponentialGraphQLError } from '@exponentialcms/client';
import { createWriter, mutations, type ContentPayload } from '@exponentialcms/write';
import { show } from '../_mock/site.js';
import { mockRepository } from '../_mock/repository.js';

const site = mockRepository();
const writer = createWriter(createClient({ url: 'https://demo.example.com', auth: apiKey('expk_1_secret'), fetch: site.fetch }));

// 1. one request, run one after the other by the server; answers in the same order
const answers = await writer.batch([
  mutations.createContent({ parentId: 60, classIdentifier: 'folder', fields: { name: 'Archive' } }),
  mutations.hideContent({ nodeId: 868 }),
  mutations.setObjectStates({ id: 312, states: ['review/approved'] }),
]);
const [created, hidden] = answers as [ContentPayload, ContentPayload, ContentPayload];
show(answers.map((a) => (a as ContentPayload).status));
assert.equal(created.status, 'PUBLISHED');
assert.equal(hidden.status, 'DONE');
assert.equal(site.requests.length, 1);
assert.match(site.requests[0]?.query ?? '', /^mutation ExponentialBatch\(/);

// 2. no transaction across them: a failure answers null with an error, and what ran before it stays done
try {
  await writer.batch([
    mutations.revealContent({ nodeId: 868 }),
    mutations.moveContent({ nodeId: 999_999, newParentId: 60 }), // there is no such location
  ]);
  assert.fail('the batch should have thrown');
} catch (error) {
  assert.ok(error instanceof ExponentialGraphQLError);
  assert.deepEqual(error.codes, ['NOT_FOUND']);
  const data = error.data as Record<string, ContentPayload | null>;
  assert.equal(data['m0']?.status, 'DONE'); // the reveal happened
  assert.equal(data['m1'], null);
  assert.deepEqual(error.errors[0]?.path, ['m1']);
}
assert.equal(site.nodes.get(868)?.hidden, false);

// 3. the same batch with the client's allowPartial: build it yourself (see example 10) to get data and errors together
