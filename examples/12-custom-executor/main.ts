// The writer needs only a request() method: a test double, a client of your own, or a wrapper that adds behavior.
import assert from 'node:assert/strict';
import { apiKey, createClient } from '@exponentialcms/client';
import { ExponentialWriter, type GraphQLExecutor } from '@exponentialcms/write';
import { show } from '../_mock/site.js';
import { mockRepository } from '../_mock/repository.js';

// 1. a test double that records documents and answers by alias
const sent: { query: string; variables: Record<string, unknown> | undefined; mutation: boolean | undefined }[] = [];
const double: GraphQLExecutor = {
  async request<TData>(query: string, variables?: Record<string, unknown>, options?: { mutation?: boolean }): Promise<TData> {
    sent.push({ query, variables, mutation: options?.mutation });
    return { m0: { status: 'DONE', contentId: 312, nodeId: 868, version: null, content: null } } as TData;
  },
};
const recorded = new ExponentialWriter(double);
const answer = await recorded.hideContent({ nodeId: 868 });
assert.equal(answer.status, 'DONE');
assert.equal(sent[0]?.mutation, true, 'the writer always marks mutations');
assert.deepEqual(sent[0]?.variables, { m0_nodeId: 868 });

// 2. a wrapper around a real client: an audit line for every write
const site = mockRepository();
const client = createClient({ url: 'https://demo.example.com', auth: apiKey('expk_1_secret'), fetch: site.fetch });
const audit: string[] = [];
const audited: GraphQLExecutor = {
  async request<TData>(query: string, variables?: Record<string, unknown>, options?: { mutation?: boolean; signal?: AbortSignal }): Promise<TData> {
    const fields = [...query.matchAll(/^\s*m\d+: (\w+)\(/gm)].map((m) => m[1]);
    audit.push(`${options?.mutation ? 'write' : 'read'} ${fields.join(', ') || 'query'}`);
    return client.request<TData>(query, variables, options);
  },
};
const writer = new ExponentialWriter(audited);
await writer.updateContent({ id: 312, fields: { title: 'Audited title' } });
show(audit);
assert.deepEqual(audit, ['write updateContent']);
