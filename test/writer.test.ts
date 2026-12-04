import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildMutation, createWriter, mutations, toFieldInputs, type GraphQLExecutor } from '../src/index.js';

interface Sent {
  query: string;
  variables: Record<string, unknown> | undefined;
  options: { mutation?: boolean; signal?: AbortSignal } | undefined;
}

function executor(answer: (sent: Sent) => unknown): { executor: GraphQLExecutor; sent: Sent[] } {
  const sent: Sent[] = [];
  return {
    sent,
    executor: {
      async request<TData>(query: string, variables?: Record<string, unknown>, options?: { mutation?: boolean; signal?: AbortSignal }): Promise<TData> {
        const s = { query, variables, options };
        sent.push(s);
        return answer(s) as TData;
      },
    },
  };
}

test('fields as an object or a list', () => {
  assert.deepEqual(toFieldInputs({ name: 'News', rating: 3, featured: true }), [
    { identifier: 'name', value: 'News' },
    { identifier: 'rating', value: '3' },
    { identifier: 'featured', value: '1' },
  ]);
  assert.deepEqual(toFieldInputs([{ identifier: 'intro', value: 'a\n\nb', format: 'TEXT' }]), [{ identifier: 'intro', value: 'a\n\nb', format: 'TEXT' }]);
  assert.throws(() => toFieldInputs({ 'bad name': 'x' }), TypeError);
  assert.throws(() => toFieldInputs([{ identifier: 'x', format: 'MARKDOWN' as 'RAW' }]), TypeError);
});

test('createContent sends one mutation with typed variables and reads its answer', async () => {
  const { executor: e, sent } = executor(() => ({ m0: { status: 'PUBLISHED', contentId: 59338, nodeId: 57446, version: 1, content: { id: 59338, name: 'News', url: '/news' } } }));
  const writer = createWriter(e);
  const payload = await writer.createContent({ parentId: 2, classIdentifier: 'folder', fields: { name: 'News' }, publish: true });
  assert.equal(payload.status, 'PUBLISHED');
  assert.equal(payload.content?.url, '/news');
  const call = sent[0];
  assert.ok(call);
  assert.equal(call.options?.mutation, true);
  assert.equal(
    call.query,
    'mutation ExponentialWrite($m0_parentId: Int!, $m0_classIdentifier: String!, $m0_fields: [FieldInput!]!, $m0_publish: Boolean) {\n' +
      '  m0: createContent(parentId: $m0_parentId, classIdentifier: $m0_classIdentifier, fields: $m0_fields, publish: $m0_publish) { status contentId nodeId version content { id name url } }\n}',
  );
  assert.deepEqual(call.variables, { m0_parentId: 2, m0_classIdentifier: 'folder', m0_fields: [{ identifier: 'name', value: 'News' }], m0_publish: true });
});

test('a selection of your own, and none for a removal', async () => {
  const { executor: e, sent } = executor(() => ({ m0: { status: 'TRASHED', contentId: 5, nodeId: null, version: null, content: null } }));
  const writer = createWriter(e);
  await writer.updateContent({ id: 5, fields: { title: 'x' }, publish: false }, { select: 'name ... on ng_article { title }' });
  assert.match(sent[0]?.query ?? '', /content \{ name \.\.\. on ng_article \{ title \} \}/);
  await writer.deleteContent({ nodeId: 9, trash: true });
  assert.match(sent[1]?.query ?? '', /deleteContent\(nodeId: \$m0_nodeId, trash: \$m0_trash\) \{ status contentId nodeId version \}/);
  assert.throws(() => mutations.deleteContent({ id: 1, nodeId: 2 } as never), TypeError);
  assert.throws(() => mutations.updateContent({ id: 1, fields: {} }, 'name }'), TypeError);
});

test('a draft, a preview token, the preview and the publish', async () => {
  const { executor: e, sent } = executor((s) => {
    if (s.query.includes('createPreviewToken')) return { m0: { token: 'exp1.abc', expires: '2026-12-03T12:00:00+00:00', contentId: 5, version: 2 } };
    if (s.query.includes('preview(token')) return { preview: { id: 5, name: 'Draft', url: null } };
    return { m0: { status: 'PUBLISHED', contentId: 5, nodeId: 9, version: 2, content: null } };
  });
  const writer = createWriter(e);
  const token = await writer.createPreviewToken({ id: 5, version: 2, ttl: 600 });
  assert.equal(token.token, 'exp1.abc');
  assert.deepEqual(sent[0]?.variables, { m0_id: 5, m0_version: 2, m0_ttl: 600 });
  const draft = await writer.preview(token.token);
  assert.equal(draft.name, 'Draft');
  assert.equal(sent[1]?.options?.mutation, false);
  assert.deepEqual(sent[1]?.variables, { token: 'exp1.abc' });
  assert.equal((await writer.publishDraft({ id: 5, version: 2 })).status, 'PUBLISHED');
});

test('a batch runs several mutations in one request, answers in order', async () => {
  const { executor: e, sent } = executor(() => ({
    m0: { status: 'DONE', contentId: 5, nodeId: 9, version: null, content: null },
    m1: { status: 'DONE', contentId: 5, nodeId: 9, version: null, content: null },
    m2: { status: 'DONE', contentId: 5, nodeId: 12, version: null, content: null },
  }));
  const writer = createWriter(e);
  const answers = await writer.batch([
    mutations.moveContent({ nodeId: 9, newParentId: 3 }),
    mutations.hideContent({ nodeId: 9 }),
    mutations.addLocation({ id: 5, parentId: 4 }),
  ]);
  assert.equal(answers.length, 3);
  assert.equal(sent.length, 1);
  assert.match(sent[0]?.query ?? '', /^mutation ExponentialBatch\(\$m0_nodeId: Int!, \$m0_newParentId: Int!, \$m1_nodeId: Int!, \$m2_id: Int!, \$m2_parentId: Int!\)/);
  assert.match(sent[0]?.query ?? '', /m1: hideContent\(nodeId: \$m1_nodeId\)/);
  assert.throws(() => buildMutation([]), TypeError);
  assert.throws(() => buildMutation([mutations.hideContent({ nodeId: 1 })], 'bad name'), TypeError);
});

test('the client of @exponentialcms/client fits GraphQLExecutor', () => {
  // the request() of ExponentialClient, as declared there
  interface ClientLike {
    request<TData = unknown, TVariables extends Record<string, unknown> = Record<string, unknown>>(
      document: string,
      variables?: TVariables,
      options?: { signal?: AbortSignal; operationName?: string; allowPartial?: boolean; headers?: Record<string, string>; mutation?: boolean; method?: 'GET' | 'POST' },
    ): Promise<TData>;
  }
  const client: ClientLike = { request: async <TData>() => ({}) as TData };
  const fits: GraphQLExecutor = client;
  assert.ok(createWriter(fits));
});

test('files and broken selections are refused before anything is sent', async () => {
  assert.throws(() => toFieldInputs([{ identifier: 'image', upload: {} } as never]), /Blob or a File/);
  const { executor: e, sent } = executor(() => ({}));
  await assert.rejects(createWriter(e).preview('t', 'name } x {'), TypeError);
  assert.equal(sent.length, 0);
});

test('uploadImage and file fields carry the file to the client', async () => {
  const { executor: e, sent } = executor(() => ({ m0: { status: 'PUBLISHED', contentId: 9, nodeId: 10, version: 1, content: null } }));
  const file = new File([new Uint8Array([1])], 'a.jpg', { type: 'image/jpeg' });
  await createWriter(e).uploadImage({ parentId: 52, file, alt: 'Harbour' });
  assert.match(sent[0]?.query ?? '', /\$m0_file: Upload!/);
  assert.equal(sent[0]?.variables?.['m0_file'], file);
  assert.deepEqual(toFieldInputs([{ identifier: 'image', upload: file }]), [{ identifier: 'image', upload: file }]);
  assert.throws(() => mutations.uploadImage({ parentId: 1, file: 'a.jpg' as never }), TypeError);
});

test('assignSection and setObjectStates', async () => {
  const { executor: e, sent } = executor(() => ({ m0: { status: 'DONE', contentId: 5, nodeId: 9, version: null, content: null } }));
  const writer = createWriter(e);
  await writer.assignSection({ nodeId: 9, sectionId: 3, scope: 'object' });
  assert.match(sent[0]?.query ?? '', /m0: assignSection\(nodeId: \$m0_nodeId, sectionId: \$m0_sectionId, scope: \$m0_scope\)/);
  await writer.setObjectStates({ id: 5, states: ['review/approved'] });
  assert.deepEqual(sent[1]?.variables, { m0_id: 5, m0_states: ['review/approved'] });
  assert.throws(() => mutations.setObjectStates({ id: 5, states: ['approved'] }), TypeError);
});

test('restoreContent, with and without a parent', async () => {
  const { executor: e, sent } = executor(() => ({ m0: { status: 'PUBLISHED', contentId: 5, nodeId: 9, version: 2, content: null } }));
  const writer = createWriter(e);
  await writer.restoreContent({ id: 5 });
  assert.deepEqual(sent[0]?.variables, { m0_id: 5 });
  await writer.restoreContent({ id: 5, parentId: 2 });
  assert.match(sent[1]?.query ?? '', /restoreContent\(id: \$m0_id, parentId: \$m0_parentId\)/);
});
