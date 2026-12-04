// buildMutation and MutationSpec: send the document yourself, with request options of your own, or add a mutation the
// writer has no method for (a schema extension's).
import assert from 'node:assert/strict';
import { apiKey, createClient } from '@exponentialcms/client';
import { buildMutation, mutations, type ContentPayload, type MutationSpec } from '@exponentialcms/write';
import { show } from '../_mock/site.js';
import { mockRepository } from '../_mock/repository.js';

const site = mockRepository();
const client = createClient({ url: 'https://demo.example.com', auth: apiKey('expk_1_secret'), fetch: site.fetch });

// 1. the document of two specs
const { query, variables, aliases } = buildMutation(
  [mutations.publishDraft({ id: 312, version: 1 }, 'id name'), mutations.hideContent({ nodeId: 868 }, '')],
  'PublishAndHide',
);
show(query);
assert.equal(
  query,
  'mutation PublishAndHide($m0_id: Int!, $m0_version: Int!, $m1_nodeId: Int!) {\n' +
    '  m0: publishDraft(id: $m0_id, version: $m0_version) { status contentId nodeId version content { id name } }\n' +
    '  m1: hideContent(nodeId: $m1_nodeId) { status contentId nodeId version }\n}',
);
assert.deepEqual(variables, { m0_id: 312, m0_version: 1, m1_nodeId: 868 });
assert.deepEqual(aliases, ['m0', 'm1']);

// 2. send it with options the writer does not pass: allowPartial gives data and errors together
const result = await client.execute<Record<string, ContentPayload | null>>(query, variables, { mutation: true, allowPartial: true });
assert.equal(result.errors?.[0]?.extensions?.code, 'NOT_FOUND'); // version 1 is already published
assert.equal(result.data['m1']?.status, 'DONE');

// 3. a spec of your own: undefined arguments are left out by the spec functions; here we write it by hand
const custom: MutationSpec = { field: 'revealContent', args: { nodeId: { type: 'Int!', value: 868 } }, answer: 'status nodeId' };
const built = buildMutation([custom]);
assert.match(built.query, /^mutation ExponentialWrite\(\$m0_nodeId: Int!\) \{\n {2}m0: revealContent\(nodeId: \$m0_nodeId\) \{ status nodeId \}\n\}$/);

// 4. refused before sending
assert.throws(() => buildMutation([]), /Nothing to write/);
assert.throws(() => buildMutation([custom], 'not a name'), /Not an operation name/);
// undefined arguments do not appear
assert.equal(Object.keys(mutations.createPreviewToken({ id: 1 }).args).join(), 'id');
