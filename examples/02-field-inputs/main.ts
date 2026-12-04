// Fields: the object form, the list form, rich text formats, and what toFieldInputs refuses.
import assert from 'node:assert/strict';
import { apiKey, createClient } from '@exponentialcms/client';
import { createWriter, toFieldInputs, type FieldInput, type Fields } from '@exponentialcms/write';
import { show } from '../_mock/site.js';
import { mockRepository } from '../_mock/repository.js';

// 1. the object form: identifier => value; numbers become digits, booleans 1 or 0
const simple: Fields = { title: 'Breakfast that lasts', priority: 3, featured: true };
assert.deepEqual(toFieldInputs(simple), [
  { identifier: 'title', value: 'Breakfast that lasts' },
  { identifier: 'priority', value: '3' },
  { identifier: 'featured', value: '1' },
]);

// 2. the list form: formats for rich text, string formats of other datatypes
const detailed: FieldInput[] = [
  { identifier: 'title', value: 'Breakfast that lasts' },
  { identifier: 'intro', value: 'Oats.\n\nNuts.', format: 'TEXT' },                 // ezxmltext from plain text
  { identifier: 'body', value: '<p>Soak them <strong>overnight</strong>.</p>', format: 'HTML' }, // ezxmltext from HTML
  { identifier: 'publish_date', value: String(Math.floor(Date.UTC(2026, 11, 1) / 1000)) },     // ezdate: a Unix time
  { identifier: 'difficulty', value: 'Easy' },                                        // ezselection: option names, | between
  { identifier: 'related', value: '312-313' },                                        // ezobjectrelationlist: ids, - between
];
assert.equal(toFieldInputs(detailed), detailed);

// 3. what is refused before anything is sent
assert.throws(() => toFieldInputs({ 'short title': 'x' }), /Not an attribute identifier/);
assert.throws(() => toFieldInputs([{ identifier: 'intro', value: 'x', format: 'MARKDOWN' as 'RAW' }]), /Not a field format/);
assert.throws(() => toFieldInputs([{ identifier: 'image', upload: 'photo.jpg' as unknown as Blob }]), /Blob or a File/);

// 4. both forms work in every mutation that takes fields
const site = mockRepository({ requiredFields: { ng_article: ['title'] } });
const writer = createWriter(createClient({ url: 'https://demo.example.com', auth: apiKey('expk_1_secret'), fetch: site.fetch }));
const article = await writer.createContent({ parentId: 60, classIdentifier: 'ng_article', fields: detailed });
show(article.content);
assert.equal(article.status, 'PUBLISHED');
assert.equal((article.content as unknown as Record<string, string>)['intro'], '<p>Oats.</p><p>Nuts.</p>');
