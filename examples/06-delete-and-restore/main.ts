// Removing: one location or the whole object, to the trash or for good; restoring from the trash.
import assert from 'node:assert/strict';
import { apiKey, createClient } from '@exponentialcms/client';
import { createWriter, mutations } from '@exponentialcms/write';
import { show } from '../_mock/site.js';
import { mockRepository } from '../_mock/repository.js';

const site = mockRepository();
const writer = createWriter(createClient({ url: 'https://demo.example.com', auth: apiKey('expk_1_secret'), fetch: site.fetch }));

// 1. an object with two locations: removing one location keeps the object
const extra = await writer.addLocation({ id: 312, parentId: 2 });
const one = await writer.deleteContent({ nodeId: extra.nodeId ?? 0 });
assert.equal(one.status, 'DONE');
assert.equal(site.objects.get(312)?.nodeIds.length, 1);

// 2. the whole object to the trash (the default)
const trashed = await writer.deleteContent({ id: 312 });
show(trashed);
assert.equal(trashed.status, 'TRASHED');
assert.equal(trashed.content, undefined, 'a removal answers no content');

// 3. back from the trash, below its original parent
const restored = await writer.restoreContent({ id: 312 });
assert.equal(restored.status, 'PUBLISHED');
assert.equal(restored.content?.url, '/news/ten-minutes-of-mobility');

// 4. ... or below another parent (needed when the original parent is gone)
await writer.deleteContent({ id: 312 });
const elsewhere = await writer.restoreContent({ id: 312, parentId: 2 });
assert.equal(elsewhere.content?.url, '/ten-minutes-of-mobility');

// 5. for good: never comes back
const gone = await writer.deleteContent({ id: 312, trash: false });
assert.equal(gone.status, 'DELETED');
await assert.rejects(writer.restoreContent({ id: 312 }), (e: Error & { codes?: string[] }) => e.codes?.[0] === 'NOT_FOUND');

// exactly one of id and nodeId, checked before sending
assert.throws(() => mutations.deleteContent({ id: 1, nodeId: 2 } as never), /exactly one of id and nodeId/);
