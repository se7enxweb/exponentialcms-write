// Files: uploadImage, and a file field of createContent.
import assert from 'node:assert/strict';
import { apiKey, createClient } from '@exponentialcms/client';
import { createWriter, mutations } from '@exponentialcms/write';
import { show } from '../_mock/site.js';
import { mockRepository } from '../_mock/repository.js';

const site = mockRepository();
const writer = createWriter(createClient({ url: 'https://demo.example.com', auth: apiKey('expk_1_secret'), fetch: site.fetch }));

// a PNG's first bytes are enough for the mock; in Node read a real one with fs.openAsBlob(path)
const png = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], 'harbour.png', { type: 'image/png' });

const image = await writer.uploadImage({ parentId: 60, file: png, alt: 'The harbour at dawn' });
show(image.status, image.content?.name, site.uploads);
assert.equal(image.status, 'PUBLISHED');
assert.equal(image.content?.name, 'harbour');
assert.deepEqual(site.uploads[0], { name: 'harbour.png', type: 'image/png', size: 8 });
// the client sent it as multipart: the file is not in the JSON variables
assert.equal(site.requests[0]?.variables?.['m0_file'], null);

// another class and field names, a draft
const draft = await writer.uploadImage({ parentId: 60, file: png, name: 'Harbour', classIdentifier: 'ng_image', fieldIdentifier: 'image', nameIdentifier: 'title', publish: false });
assert.equal(draft.status, 'DRAFT');

// a file field of any class: FieldInput.upload
const pdf = new File(['%PDF-1.7'], 'prices.pdf', { type: 'application/pdf' });
const file = await writer.createContent({ parentId: 60, classIdentifier: 'file', fields: [{ identifier: 'name', value: 'Price list' }, { identifier: 'file', upload: pdf }] });
assert.equal(file.status, 'PUBLISHED');

// a path is never a file
assert.throws(() => mutations.uploadImage({ parentId: 60, file: './harbour.png' as unknown as Blob }), /Blob or a File/);
