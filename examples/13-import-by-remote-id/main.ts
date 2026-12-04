// An import: create or update each item of a feed, keyed by a remote id, so running it twice changes nothing new.
import assert from 'node:assert/strict';
import { apiKey, createClient, gql } from '@exponentialcms/client';
import { createWriter, type ContentPayload } from '@exponentialcms/write';
import { show } from '../_mock/site.js';
import { mockRepository } from '../_mock/repository.js';

const site = mockRepository();
const client = createClient({ url: 'https://demo.example.com', auth: apiKey('expk_1_secret'), fetch: site.fetch });
const writer = createWriter(client);

interface FeedItem {
  guid: string;
  title: string;
  summary: string;
}
const feed: FeedItem[] = [
  { guid: 'feed-2026-001', title: 'Spring opening hours', summary: 'Longer evenings.\n\nFrom March.' },
  { guid: 'feed-2026-002', title: 'New yoga class', summary: 'Tuesdays at seven.' },
];

const ByRemoteId = gql<{ content: { id: number } | null }, { remoteId: string }>`
  query ByRemoteId($remoteId: String) { content(remoteId: $remoteId) { id } }
`;

async function upsert(item: FeedItem): Promise<ContentPayload> {
  const remoteId = `import:${item.guid}`;
  const fields = [
    { identifier: 'title', value: item.title },
    { identifier: 'intro', value: item.summary, format: 'TEXT' as const },
  ];
  const existing = await client.request(ByRemoteId, { remoteId });
  return existing.content
    ? writer.updateContent({ id: existing.content.id, fields })
    : writer.createContent({ parentId: 60, classIdentifier: 'ng_article', remoteId, fields });
}

const first = [];
for (const item of feed) first.push(await upsert(item)); // one after the other: keep the server's load and order predictable
show(first.map((p) => `${p.status} ${p.contentId} v${p.version}`));
assert.deepEqual(first.map((p) => p.version), [1, 1]);

const second = [];
for (const item of feed) second.push(await upsert(item));
assert.deepEqual(second.map((p) => p.version), [2, 2], 'the second run updates, it creates nothing');
assert.deepEqual(second.map((p) => p.contentId), first.map((p) => p.contentId));
