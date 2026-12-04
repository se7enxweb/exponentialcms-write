// What can go wrong when writing, and how the writer and client handle it.
import assert from 'node:assert/strict';
import { apiKey, createClient, ExponentialGraphQLError, ExponentialHttpError } from '@exponentialcms/client';
import { createWriter } from '@exponentialcms/write';
import { show } from '../_mock/site.js';
import { mockRepository } from '../_mock/repository.js';

const url = 'https://demo.example.com';
const key = apiKey('expk_1_secret');
const codeOf = async (promise: Promise<unknown>): Promise<string | undefined> => {
  try {
    await promise;
    return undefined;
  } catch (error) {
    if (error instanceof ExponentialGraphQLError) return error.codes[0];
    throw error;
  }
};

// anonymous: refused (AnonymousMutations=disabled is the server's default)
const site = mockRepository({ requiredFields: { ng_article: ['title'] }, forbiddenParents: [2] });
const anonymous = createWriter(createClient({ url, fetch: site.fetch }));
assert.equal(await codeOf(anonymous.hideContent({ nodeId: 868 })), 'FORBIDDEN');

const writer = createWriter(createClient({ url, auth: key, fetch: site.fetch }));
assert.equal(await codeOf(writer.createContent({ parentId: 2, classIdentifier: 'folder', fields: { name: 'x' } })), 'FORBIDDEN'); // policies
assert.equal(await codeOf(writer.updateContent({ id: 424242, fields: { name: 'x' } })), 'NOT_FOUND'); // not there, or not readable
assert.equal(await codeOf(writer.createContent({ parentId: 60, classIdentifier: 'ng_article', fields: { intro: 'x' } })), 'BAD_USER_INPUT'); // a required field missing

// a read-only siteaccess
const readOnly = createWriter(createClient({ url, auth: key, fetch: mockRepository({ readOnly: true }).fetch }));
assert.equal(await codeOf(readOnly.hideContent({ nodeId: 868 })), 'DISABLED');

// workflows: not errors, statuses
const workflows = mockRepository({ approvalClasses: ['ng_article'], cancelledClasses: ['folder'] });
const w = createWriter(createClient({ url, auth: key, fetch: workflows.fetch }));
assert.equal((await w.updateContent({ id: 312, fields: { title: 'Needs approval' } })).status, 'PENDING');
assert.equal((await w.updateContent({ id: 58, fields: { name: 'Cancelled' } })).status, 'CANCELLED');

// a 503 during a CMS deploy: queries are retried, mutations are not (it may have run)
const busy = mockRepository({ unavailable: 1 });
const retrying = createClient({ url, auth: key, fetch: busy.fetch, retry: { attempts: 3, baseDelayMs: 1 } });
await assert.rejects(createWriter(retrying).hideContent({ nodeId: 868 }), (e) => e instanceof ExponentialHttpError && e.status === 503);
assert.equal(busy.requests.length, 1, 'sent once');

// cancelling with a signal
const controller = new AbortController();
controller.abort();
await assert.rejects(writer.hideContent({ nodeId: 868 }, { signal: controller.signal }), { name: 'ExponentialAbortError' });
show('all failure modes checked');
