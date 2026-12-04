// The 30-second start: a client that may write, a writer over it, one new folder.
import assert from 'node:assert/strict';
import { apiKey, createClient } from '@exponentialcms/client';
import { createWriter } from '@exponentialcms/write';
import { show } from '../_mock/site.js';
import { mockRepository } from '../_mock/repository.js';

// The mock repository executes the mutations like a site would. Remove `fetch` to write to a real (test) site.
const site = mockRepository();
const client = createClient({
  url: 'https://demo.example.com',
  siteaccess: 'site',
  auth: apiKey('expk_1_secret'), // a key with graphql:read and graphql:write
  fetch: site.fetch,
});
const writer = createWriter(client);

const created = await writer.createContent({ parentId: 2, classIdentifier: 'folder', fields: { name: 'Events' } });
show(created);

assert.equal(created.status, 'PUBLISHED');
assert.equal(typeof created.contentId, 'number');
assert.equal(created.content?.name, 'Events');
assert.equal(created.content?.url, '/events');
// what went over the wire: one POST mutation with typed variables
const sent = site.requests[0];
assert.equal(sent?.method, 'POST');
assert.match(sent?.query ?? '', /^mutation ExponentialWrite\(\$m0_parentId: Int!/);
assert.deepEqual(sent?.variables?.['m0_fields'], [{ identifier: 'name', value: 'Events' }]);
