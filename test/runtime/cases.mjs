// Runtime cases of @exponentialcms/write: run by exponentialcms-ci's runtime matrix in Node.js, Bun, Deno and workerd
// against its echo server. The built writer sends its mutations through @exponentialcms/client over real HTTP, so
// each runtime's own fetch, FormData, File, Blob and AbortSignal are what is tested: multipart uploads, timeouts,
// aborts, error statuses, and that a mutation is sent exactly once, never retried. The client is imported by its path
// in node_modules (a devDependency from git), which every runtime resolves the same way.
/* global fetch, File, Blob, AbortSignal */
import { ExponentialAbortError, ExponentialTimeoutError, apiKey, createClient } from '../../node_modules/@exponentialcms/client/dist/esm/index.js';
import { buildMutation, createWriter, mutations } from '../../dist/esm/index.js';

/**
 * The client against the echo server, retries on (so a retried mutation would show), wrapped as the writer's
 * executor: it records the options the writer passes and answers the echo under every alias the writer reads.
 */
function echoWriter(base, clientOptions = {}) {
  const client = createClient({ url: base, siteaccess: 'site', auth: apiKey('expk_runtime_test'), retry: { attempts: 3, baseDelayMs: 10, maxDelayMs: 50 }, ...clientOptions });
  const sent = [];
  const executor = {
    async request(query, variables, options) {
      sent.push({ query, variables, options });
      const data = await client.request(query, variables, options);
      return { m0: data, m1: data, m2: data };
    },
  };
  return { writer: createWriter(executor), sent, client };
}

const graphqlRequests = async (base) => (await (await fetch(`${base}/log`)).json()).filter((r) => r.path === '/api/graphql').length;
const reset = (base) => fetch(`${base}/log/reset`, { method: 'POST' });

export default [
  {
    name: 'createContent(): a JSON POST with typed variables, the siteaccess and the key, marked as a mutation',
    async run({ base, assert }) {
      const { writer, sent } = echoWriter(base);
      const answer = await writer.createContent({ parentId: 556, classIdentifier: 'ng_article', remoteId: 'import:42', fields: { title: 'Hello "world" } mutation {' } });
      const { echo } = answer;
      assert.equal(echo.siteaccess, 'site');
      assert.equal(echo.authorization, 'present');
      assert.equal(echo.query, sent[0].query);
      assert.ok(!echo.query.includes('Hello'), 'a value leaked into the document');
      assert.equal(echo.variables.m0_remoteId ?? Object.values(echo.variables).find((v) => v === 'import:42'), 'import:42');
      assert.equal(sent[0].options.mutation, true);
    },
  },
  {
    name: 'uploadImage(): a File goes out as a GraphQL multipart request, its bytes and type intact',
    async run({ base, assert }) {
      const { writer } = echoWriter(base);
      const file = new File(['GIF89a runtime test'], 'harbour.gif', { type: 'image/gif' });
      const { upload } = await writer.uploadImage({ parentId: 51, file, name: 'Harbour', alt: 'The harbour at dawn' });
      assert.equal(upload.files.length, 1);
      assert.equal(upload.files[0].filename, 'harbour.gif');
      assert.equal(upload.files[0].type, 'image/gif');
      assert.equal(upload.files[0].size, 19);
      assert.equal(upload.files[0].head, 'GIF89a runtime test');
      const [path] = Object.values(upload.map).flat();
      assert.match(path, /^variables\.[A-Za-z0-9_]+$/);
      assert.equal(upload.operations.variables[path.slice('variables.'.length)], null);
      assert.match(upload.operations.query, /uploadImage/);
    },
  },
  {
    name: 'createContent() with a Blob in a file field: multipart, the Blob mapped into the fields list',
    async run({ base, assert }) {
      const { writer } = echoWriter(base);
      const blob = new Blob([new Uint8Array([37, 80, 68, 70, 45])], { type: 'application/pdf' });
      const { upload } = await writer.createContent({
        parentId: 2, classIdentifier: 'file',
        fields: [{ identifier: 'name', value: 'Price list' }, { identifier: 'file', upload: blob }],
      });
      assert.equal(upload.files.length, 1);
      assert.equal(upload.files[0].type, 'application/pdf');
      assert.equal(upload.files[0].size, 5);
      assert.equal(upload.files[0].head, '%PDF-');
      const [path] = Object.values(upload.map).flat();
      assert.match(path, /^variables\.[A-Za-z0-9_]+\.1\.upload$/);
    },
  },
  {
    name: 'a 503 answer: the mutation is sent once and fails with the status; a query (preview) fails with it too',
    async run({ base, assert }) {
      const { writer } = echoWriter(base, { headers: { 'X-Echo-Status': '503' } });
      await reset(base);
      const error = await assert.rejects(() => writer.publishDraft({ id: 312, version: 4 }));
      assert.equal(error.status, 503, `${error?.name}: ${error?.message}`);
      assert.equal(await graphqlRequests(base), 1, 'the mutation was retried');
      // the echo's 503 carries a GraphQL errors body, which the client reports as ExponentialGraphQLError and does
      // not retry (only a 503 without a GraphQL body is); the timeout case below shows a mutation is not retried
      // where a query would be
      const previewError = await assert.rejects(() => writer.preview('token-1'));
      assert.equal(previewError.status, 503, `${previewError?.name}: ${previewError?.message}`);
    },
  },
  {
    name: 'timeoutMs: a slow mutation ends in ExponentialTimeoutError after one request, not retried',
    async run({ base, assert }) {
      const { writer } = echoWriter(base, { timeoutMs: 150, headers: { 'X-Echo-Delay': '3000' } });
      await reset(base);
      const started = Date.now();
      await assert.rejects(() => writer.hideContent({ nodeId: 868 }), (e) => e instanceof ExponentialTimeoutError);
      assert.ok(Date.now() - started < 2500, 'the timeout did not stop the request in time');
      assert.equal(await graphqlRequests(base), 1, 'the mutation was retried after its timeout');
    },
  },
  {
    name: 'WriteOptions.signal: AbortSignal.timeout() stops a mutation with ExponentialAbortError, not retried',
    async run({ base, assert }) {
      const { writer, sent } = echoWriter(base, { headers: { 'X-Echo-Delay': '3000' } });
      await reset(base);
      const started = Date.now();
      await assert.rejects(
        () => writer.moveContent({ nodeId: 868, newParentId: 2 }, { signal: AbortSignal.timeout(150) }),
        (e) => e instanceof ExponentialAbortError || e instanceof ExponentialTimeoutError,
      );
      assert.ok(Date.now() - started < 2500, 'the signal did not stop the request in time');
      assert.ok(sent[0].options.signal, 'the writer did not pass the signal on');
      assert.equal(await graphqlRequests(base), 1);
    },
  },
  {
    name: 'batch(): several mutations in one request, with aliases and their own variables',
    async run({ base, assert }) {
      const { writer } = echoWriter(base);
      await reset(base);
      const [first] = await writer.batch([mutations.hideContent({ nodeId: 868 }), mutations.assignSection({ nodeId: 312, sectionId: 3 })]);
      assert.match(first.echo.query, /m0: hideContent\(/);
      assert.match(first.echo.query, /m1: assignSection\(/);
      const built = buildMutation([mutations.hideContent({ nodeId: 868 }), mutations.assignSection({ nodeId: 312, sectionId: 3 })], 'ExponentialBatch');
      assert.deepEqual(first.echo.variables, built.variables);
      assert.equal(await graphqlRequests(base), 1);
    },
  },
];
