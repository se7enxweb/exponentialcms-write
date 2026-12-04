// Sections and object states.
import assert from 'node:assert/strict';
import { apiKey, createClient } from '@exponentialcms/client';
import { createWriter, mutations } from '@exponentialcms/write';
import { show } from '../_mock/site.js';
import { mockRepository } from '../_mock/repository.js';

const site = mockRepository();
const writer = createWriter(createClient({ url: 'https://demo.example.com', auth: apiKey('expk_1_secret'), fetch: site.fetch }));

// the News folder (node 60) and everything below it into section 6
const subtree = await writer.assignSection({ nodeId: 60, sectionId: 6 });
assert.equal(subtree.status, 'DONE');
assert.equal(site.objects.get(58)?.sectionId, 6);
assert.equal(site.objects.get(312)?.sectionId, 6, 'the article below it too');

// only the object at that location
await writer.assignSection({ nodeId: 868, sectionId: 3, scope: 'object' });
assert.equal(site.objects.get(312)?.sectionId, 3);
assert.equal(site.objects.get(58)?.sectionId, 6);

// object states, each group/state by identifier
const states = await writer.setObjectStates({ id: 312, states: ['review/draft', 'visibility/members'] });
show(site.objects.get(312)?.states);
assert.equal(states.status, 'DONE');
assert.deepEqual(site.objects.get(312)?.states, ['review/draft', 'visibility/members']);

// a state that is not group/state is refused before sending; an unknown one by the server
assert.throws(() => mutations.setObjectStates({ id: 312, states: ['approved'] }), /group\/state/);
await assert.rejects(writer.setObjectStates({ id: 312, states: ['review/lost'] }), (e: Error & { codes?: string[] }) => e.codes?.[0] === 'BAD_USER_INPUT');
