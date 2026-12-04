// Locations: move, add a second place, hide and reveal.
import assert from 'node:assert/strict';
import { apiKey, createClient } from '@exponentialcms/client';
import { createWriter } from '@exponentialcms/write';
import { show } from '../_mock/site.js';
import { mockRepository } from '../_mock/repository.js';

const site = mockRepository({ forbiddenParents: [2] });
const writer = createWriter(createClient({ url: 'https://demo.example.com', auth: apiKey('expk_1_secret'), fetch: site.fetch }));

// a second folder to move into
const archive = await writer.createContent({ parentId: 60, classIdentifier: 'folder', fields: { name: 'Archive' } });
const archiveNode = archive.nodeId ?? 0;

// move the article (node 868) below the archive
const moved = await writer.moveContent({ nodeId: 868, newParentId: archiveNode });
show(moved.status, moved.content?.url);
assert.equal(moved.status, 'DONE');
assert.equal(moved.content?.url, '/news/archive/ten-minutes-of-mobility');

// place it at one more location as well: one object, two nodes
const added = await writer.addLocation({ id: 312, parentId: 60 });
assert.equal(added.status, 'DONE');
assert.notEqual(added.nodeId, 868);
assert.equal(site.objects.get(312)?.nodeIds.length, 2);

// hide the archive and everything below it, then reveal it
assert.equal((await writer.hideContent({ nodeId: archiveNode })).status, 'DONE');
assert.equal(site.nodes.get(archiveNode)?.hidden, true);
assert.equal((await writer.revealContent({ nodeId: archiveNode })).status, 'DONE');

// a move the user's policies do not allow
await assert.rejects(writer.moveContent({ nodeId: 868, newParentId: 2 }), (e: Error & { codes?: string[] }) => e.codes?.[0] === 'FORBIDDEN');
