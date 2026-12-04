// New versions: update some fields, translate, and choose what the answer shows.
import assert from 'node:assert/strict';
import { apiKey, createClient } from '@exponentialcms/client';
import { createWriter, type ContentPayload, type WriteOptions } from '@exponentialcms/write';
import { show } from '../_mock/site.js';
import { mockRepository } from '../_mock/repository.js';

const site = mockRepository();
const writer = createWriter(createClient({ url: 'https://demo.example.com', auth: apiKey('expk_1_secret'), fetch: site.fetch }));

interface Article {
  id: number;
  name: string;
  title: string;
  intro: string;
}
const options: WriteOptions = { select: 'id name ... on ng_article { title intro }' };

// 1. update: only the fields given change; the others keep their value
const updated: ContentPayload<Article> = await writer.updateContent<Article>({ id: 312, fields: { title: 'Twelve minutes of mobility' } }, options);
show(updated.version, updated.content);
assert.equal(updated.status, 'PUBLISHED');
assert.equal(updated.version, 2);
assert.equal(updated.content?.title, 'Twelve minutes of mobility');
assert.equal(updated.content?.intro, 'Stand up.');
assert.match(site.requests[0]?.query ?? '', /content \{ id name \.\.\. on ng_article \{ title intro \} \}/);

// 2. translate: a new version in German, copied from the main language, with these fields over it
const german = await writer.translateContent<Article>({ id: 312, language: 'ger-DE', fields: { title: 'Zwölf Minuten Mobilität' } }, options);
assert.equal(german.status, 'PUBLISHED');
assert.equal(german.content?.title, 'Zwölf Minuten Mobilität');

// 3. a draft of an update, published later
const draft = await writer.updateContent({ id: 312, fields: { intro: 'Sit down first.' }, publish: false });
assert.equal(draft.status, 'DRAFT');
assert.equal((await writer.publishDraft({ id: 312, version: draft.version ?? 0 })).status, 'PUBLISHED');

// 4. no content in the answer at all
await writer.updateContent({ id: 312, fields: { intro: 'Stand up.' } }, { select: '' });
assert.doesNotMatch(site.requests.at(-1)?.query ?? '', /content \{/);

// 5. a selection with unbalanced braces is refused before sending
assert.throws(() => writer.updateContent({ id: 312, fields: {} }, { select: 'name ... on ng_article { title' }), /unbalanced braces/);
