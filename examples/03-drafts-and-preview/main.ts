// A draft first, a preview link for the editor, then publish.
import assert from 'node:assert/strict';
import { apiKey, createClient } from '@exponentialcms/client';
import { createWriter, type MutationStatus, type PreviewToken } from '@exponentialcms/write';
import { show } from '../_mock/site.js';
import { mockRepository } from '../_mock/repository.js';

const site = mockRepository();
const url = 'https://demo.example.com';
const writer = createWriter(createClient({ url, auth: apiKey('expk_1_secret'), fetch: site.fetch }));

// 1. leave a draft
const draft = await writer.createContent({ parentId: 60, classIdentifier: 'ng_article', fields: { title: 'Green lentil soup' }, publish: false });
const status: MutationStatus = draft.status;
assert.equal(status, 'DRAFT');
assert.equal(draft.version, 1);

// 2. a token the editor's browser can use without signing in
const preview: PreviewToken = await writer.createPreviewToken({ id: draft.contentId ?? 0, version: draft.version ?? 1, ttl: 600 });
show('preview link:', `https://www.example.com/api/preview?token=${encodeURIComponent(preview.token)}&to=/news`);
assert.equal(preview.contentId, draft.contentId);
assert.ok(Date.parse(preview.expires) > Date.now());

// 3. read the draft with the token: an anonymous writer is enough
const anonymous = createWriter(createClient({ url, fetch: site.fetch }));
const seen = await anonymous.preview<{ id: number; name: string }>(preview.token, 'id name');
assert.equal(seen.name, 'Green lentil soup');
// preview() is a query, sent as such (the client may retry it)
assert.match(site.requests.at(-1)?.query ?? '', /^query ExponentialPreview/);

// 4. publish that version
const published = await writer.publishDraft({ id: draft.contentId ?? 0, version: draft.version ?? 1 });
assert.equal(published.status, 'PUBLISHED');
assert.equal(published.content?.url, '/news/green-lentil-soup');

// a second publish of the same version is refused
await assert.rejects(writer.publishDraft({ id: draft.contentId ?? 0, version: 1 }), (e: Error & { codes?: string[] }) => e.codes?.[0] === 'NOT_FOUND');
