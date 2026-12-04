/**
 * The mutations of Exponential's GraphQL API, typed: each runs the kernel's own operations under the policies of
 * the user the request signs in as (an API key needs graphql:write), with the workflows that hang on them.
 *
 * The writer needs only something that sends a GraphQL request: an ExponentialClient of @exponentialcms/client, or
 * any object with the same request() method.
 */

/**
 * What the writer needs of a client: one `request()` method that sends a GraphQL document with variables and
 * returns the data. `ExponentialClient` of `@exponentialcms/client` has it; so can a test double or a client of
 * your own. The writer passes `{ mutation: true }` for every mutation (so the client never retries it) and
 * `{ mutation: false }` for `preview()`.
 *
 * @example
 * ```ts
 * import { createWriter, type GraphQLExecutor } from '@exponentialcms/write';
 *
 * // a minimal executor over fetch (no retries and no error classes: prefer the package client)
 * const executor: GraphQLExecutor = {
 *   async request<TData>(query: string, variables?: Record<string, unknown>): Promise<TData> {
 *     const response = await fetch('https://www.example.com/api/graphql', {
 *       method: 'POST',
 *       headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env['EXPONENTIAL_API_KEY'] ?? ''}` },
 *       body: JSON.stringify({ query, variables }),
 *     });
 *     const body = (await response.json()) as { data: TData; errors?: { message: string }[] };
 *     if (body.errors?.length) throw new Error(body.errors.map((e) => e.message).join('; '));
 *     return body.data;
 *   },
 * };
 * const writer = createWriter(executor);
 * ```
 */
export interface GraphQLExecutor {
  request<TData = unknown>(query: string, variables?: Record<string, unknown>, options?: { mutation?: boolean; signal?: AbortSignal }): Promise<TData>;
}

/**
 * One field to write, by its attribute identifier (the identifier of the administration, whatever the schema's
 * naming style). `value` is the field's **string format** (the CSV import format: a text as it is, an integer as
 * digits, a date as a Unix time, a selection as option names separated by `|`, a relation list as object ids
 * separated by `-`). `format` is `RAW` (default), or `TEXT` / `HTML` for rich text (`ezxmltext`) only. `upload` is
 * the file of a file field (`ezimage`, `ezbinaryfile`, `ezmedia`); the client then sends a multipart request.
 *
 * @example
 * ```ts
 * import type { FieldInput } from '@exponentialcms/write';
 *
 * const fields: FieldInput[] = [
 *   { identifier: 'title', value: 'Ten minutes of mobility' },
 *   { identifier: 'intro', value: 'Stand up.\n\nStretch.', format: 'TEXT' },
 *   { identifier: 'body', value: '<p>Every <strong>morning</strong>.</p>', format: 'HTML' },
 *   { identifier: 'publish_date', value: String(Math.floor(Date.parse('2026-12-01') / 1000)) },
 *   { identifier: 'tags', value: 'mobility|morning' },
 *   { identifier: 'image', upload: new File([new Uint8Array([0x89, 0x50])], 'stretch.png', { type: 'image/png' }) },
 * ];
 * ```
 */
export interface FieldInput {
  identifier: string;
  value?: string;
  /** RAW (default), TEXT or HTML: TEXT and HTML for rich text (ezxmltext) only. */
  format?: 'RAW' | 'TEXT' | 'HTML';
  /** The file of a file field (ezimage, ezbinaryfile, ezmedia): a Blob or File; the client sends the request multipart. */
  upload?: Blob;
}

/**
 * Fields as a list of {@link FieldInput}, or as a plain object of attribute identifier to value. In the object form
 * a number becomes its digits and a boolean `1` or `0`, all with format `RAW`; use the list form for rich text
 * formats and uploads.
 *
 * @example
 * ```ts
 * import type { Fields } from '@exponentialcms/write';
 *
 * const simple: Fields = { name: 'News', show_children: true, priority: 3 };
 * const detailed: Fields = [{ identifier: 'description', value: 'What happens.\n\nAnd why.', format: 'TEXT' }];
 * ```
 */
export type Fields = FieldInput[] | Record<string, string | number | boolean>;

/**
 * The `status` of a {@link ContentPayload}: what the server did.
 *
 * | Status | Meaning |
 * |---|---|
 * | `PUBLISHED` | the version is published |
 * | `DRAFT` | a draft was left (`publish: false`) |
 * | `PENDING` | an approval workflow holds the publish |
 * | `CANCELLED` | a workflow cancelled the operation |
 * | `DONE` | a move, hide, reveal, location, section or state change was made |
 * | `TRASHED` | moved to the trash |
 * | `DELETED` | removed for good |
 *
 * @example
 * ```ts
 * import type { MutationStatus } from '@exponentialcms/write';
 *
 * function describe(status: MutationStatus): string {
 *   return status === 'PENDING' ? 'waiting for approval' : status.toLowerCase();
 * }
 * ```
 */
export type MutationStatus = 'PUBLISHED' | 'DRAFT' | 'PENDING' | 'CANCELLED' | 'DONE' | 'TRASHED' | 'DELETED';

/**
 * The answer of every content mutation: `status`, `contentId`, `nodeId`, `version`, and `content`, the content as
 * the user may now read it, with the fields of `select` (a draft: that version). `content` is `null` for removals
 * and when the user may no longer read it. Pass your own content type as the type parameter.
 *
 * @example
 * ```ts
 * import type { ContentPayload } from '@exponentialcms/write';
 *
 * interface Article { id: number; name: string; title: string }
 * const payload: ContentPayload<Article> = await writer.updateContent<Article>(
 *   { id: 312, fields: { title: 'Twelve minutes of mobility' } },
 *   { select: 'id name ... on ng_article { title }' },
 * );
 * if (payload.status === 'PUBLISHED') console.log(payload.content?.title, 'version', payload.version);
 * ```
 */
export interface ContentPayload<TContent = DefaultContent> {
  status: MutationStatus;
  contentId: number | null;
  nodeId: number | null;
  version: number | null;
  content: TContent | null;
}

/**
 * The fields `content` has when no `select` is given: `id name url`.
 *
 * @example
 * ```ts
 * import type { DefaultContent } from '@exponentialcms/write';
 *
 * const created = await writer.createContent({ parentId: 2, classIdentifier: 'folder', fields: { name: 'News' } });
 * const content: DefaultContent | null = created.content; // { id, name, url }
 * ```
 */
export interface DefaultContent {
  id: number;
  name: string;
  url: string | null;
}

/**
 * A preview token as `createPreviewToken` answers it: the `token`, when it `expires` (ISO 8601), and the
 * `contentId` and `version` it reads. Anybody holding the token can read that version until it expires.
 *
 * @example
 * ```ts
 * import type { PreviewToken } from '@exponentialcms/write';
 *
 * const preview: PreviewToken = await writer.createPreviewToken({ id: 312, version: 4, ttl: 600 });
 * const link = `https://www.example.com/api/preview?token=${encodeURIComponent(preview.token)}&to=/news`;
 * ```
 */
export interface PreviewToken {
  token: string;
  /** ISO 8601. */
  expires: string;
  contentId: number;
  version: number;
}

/**
 * Options of one writer call: `select`, the fields of `content` to answer (a GraphQL selection without the outer
 * braces, default `id name url`; `''` asks for no content), and `signal` to cancel.
 *
 * @example
 * ```ts
 * import type { WriteOptions } from '@exponentialcms/write';
 *
 * const options: WriteOptions = { select: 'id name url ... on ng_article { title }', signal: AbortSignal.timeout(10_000) };
 * await writer.publishDraft({ id: 312, version: 4 }, options);
 * ```
 */
export interface WriteOptions {
  /** The fields of `content` to answer (GraphQL selection, default `id name url`). */
  select?: string;
  signal?: AbortSignal;
}

const DEFAULT_SELECTION = 'id name url';

/**
 * Turns {@link Fields} into a list of {@link FieldInput}, checking each: the identifier must be letters, digits,
 * `_` or `-`; `format` must be `RAW`, `TEXT` or `HTML`; an `upload` must be a `Blob` or `File`. Every mutation
 * that takes fields calls it.
 *
 * @param fields - A list of FieldInput or an object of identifier to value.
 * @throws TypeError for an identifier, a format or an upload that is not one.
 *
 * @example
 * ```ts
 * import { toFieldInputs } from '@exponentialcms/write';
 *
 * toFieldInputs({ name: 'News', priority: 3, featured: true });
 * // [{ identifier: 'name', value: 'News' }, { identifier: 'priority', value: '3' }, { identifier: 'featured', value: '1' }]
 * ```
 */
export function toFieldInputs(fields: Fields): FieldInput[] {
  const list = Array.isArray(fields)
    ? fields
    : Object.entries(fields).map(([identifier, value]): FieldInput => ({ identifier, value: typeof value === 'boolean' ? (value ? '1' : '0') : String(value) }));
  for (const field of list) {
    if (!/^[A-Za-z0-9_-]+$/.test(field.identifier)) {
      throw new TypeError(`Not an attribute identifier: ${field.identifier}`);
    }
    if (field.format !== undefined && !['RAW', 'TEXT', 'HTML'].includes(field.format)) {
      throw new TypeError(`Not a field format: ${String(field.format)}`);
    }
    if ('upload' in field && !(typeof Blob !== 'undefined' && field.upload instanceof Blob)) {
      throw new TypeError('The upload of a file field is a Blob or a File (sent as a multipart request)');
    }
  }
  return list;
}

function selection(select: string | undefined): string {
  const text = (select ?? DEFAULT_SELECTION).trim();
  if (text === '') {
    return '';
  }
  if (/[{}]/.test(text) && !balanced(text)) {
    throw new TypeError('The selection has unbalanced braces');
  }
  return ` content { ${text} }`;
}

function balanced(text: string): boolean {
  let depth = 0;
  for (const char of text) {
    depth += char === '{' ? 1 : char === '}' ? -1 : 0;
    if (depth < 0) {
      return false;
    }
  }
  return depth === 0;
}

/**
 * One mutation as data: its root `field`, its `args` with their GraphQL types and values, and the `answer`
 * selection. The functions of {@link mutations} make them; {@link buildMutation} and `ExponentialWriter.batch()`
 * turn a list of them into one request.
 *
 * @example
 * ```ts
 * import { buildMutation, type MutationSpec } from '@exponentialcms/write';
 *
 * const hide: MutationSpec = { field: 'hideContent', args: { nodeId: { type: 'Int!', value: 868 } }, answer: 'status nodeId' };
 * const { query } = buildMutation([hide]);
 * // mutation ExponentialWrite($m0_nodeId: Int!) { m0: hideContent(nodeId: $m0_nodeId) { status nodeId } }
 * ```
 */
export interface MutationSpec {
  field: string;
  args: Record<string, { type: string; value: unknown }>;
  /** The selection of the answer, without the outer braces. */
  answer: string;
}

const PAYLOAD = (select: string | undefined): string => `status contentId nodeId version${selection(select)}`;

function defined<T extends Record<string, { type: string; value: unknown }>>(args: T): T {
  return Object.fromEntries(Object.entries(args).filter(([, a]) => a.value !== undefined)) as T;
}

/**
 * Every mutation of the API as a function that returns a {@link MutationSpec}, for `ExponentialWriter.batch()`
 * and {@link buildMutation}. They check their input like the writer's methods (fields, `deleteContent`'s one of
 * `id`/`nodeId`, `uploadImage`'s file, `setObjectStates`'s `group/state`) and leave out arguments that are
 * `undefined`, so the server's defaults apply.
 *
 * @example
 * ```ts
 * import { mutations } from '@exponentialcms/write';
 *
 * const answers = await writer.batch([
 *   mutations.moveContent({ nodeId: 868, newParentId: 556 }),
 *   mutations.hideContent({ nodeId: 868 }),
 *   mutations.setObjectStates({ id: 312, states: ['review/approved'] }),
 * ]);
 * ```
 */
export const mutations = {
  createContent(input: { parentId: number; classIdentifier: string; fields: Fields; language?: string; remoteId?: string; publish?: boolean }, select?: string): MutationSpec {
    return {
      field: 'createContent',
      args: defined({
        parentId: { type: 'Int!', value: input.parentId },
        classIdentifier: { type: 'String!', value: input.classIdentifier },
        fields: { type: '[FieldInput!]!', value: toFieldInputs(input.fields) },
        language: { type: 'String', value: input.language },
        remoteId: { type: 'String', value: input.remoteId },
        publish: { type: 'Boolean', value: input.publish },
      }),
      answer: PAYLOAD(select),
    };
  },
  updateContent(input: { id: number; fields: Fields; language?: string; publish?: boolean }, select?: string): MutationSpec {
    return {
      field: 'updateContent',
      args: defined({
        id: { type: 'Int!', value: input.id },
        fields: { type: '[FieldInput!]!', value: toFieldInputs(input.fields) },
        language: { type: 'String', value: input.language },
        publish: { type: 'Boolean', value: input.publish },
      }),
      answer: PAYLOAD(select),
    };
  },
  translateContent(input: { id: number; language: string; fields?: Fields; publish?: boolean }, select?: string): MutationSpec {
    return {
      field: 'translateContent',
      args: defined({
        id: { type: 'Int!', value: input.id },
        language: { type: 'String!', value: input.language },
        fields: { type: '[FieldInput!]', value: input.fields === undefined ? undefined : toFieldInputs(input.fields) },
        publish: { type: 'Boolean', value: input.publish },
      }),
      answer: PAYLOAD(select),
    };
  },
  publishDraft(input: { id: number; version: number }, select?: string): MutationSpec {
    return {
      field: 'publishDraft',
      args: { id: { type: 'Int!', value: input.id }, version: { type: 'Int!', value: input.version } },
      answer: PAYLOAD(select),
    };
  },
  deleteContent(input: ({ id: number; nodeId?: never } | { nodeId: number; id?: never }) & { trash?: boolean }): MutationSpec {
    if ((input.id === undefined) === (input.nodeId === undefined)) {
      throw new TypeError('deleteContent takes exactly one of id and nodeId');
    }
    return {
      field: 'deleteContent',
      args: defined({
        id: { type: 'Int', value: input.id },
        nodeId: { type: 'Int', value: input.nodeId },
        trash: { type: 'Boolean', value: input.trash },
      }),
      answer: PAYLOAD(''),
    };
  },
  moveContent(input: { nodeId: number; newParentId: number }, select?: string): MutationSpec {
    return {
      field: 'moveContent',
      args: { nodeId: { type: 'Int!', value: input.nodeId }, newParentId: { type: 'Int!', value: input.newParentId } },
      answer: PAYLOAD(select),
    };
  },
  hideContent(input: { nodeId: number }, select?: string): MutationSpec {
    return { field: 'hideContent', args: { nodeId: { type: 'Int!', value: input.nodeId } }, answer: PAYLOAD(select) };
  },
  revealContent(input: { nodeId: number }, select?: string): MutationSpec {
    return { field: 'revealContent', args: { nodeId: { type: 'Int!', value: input.nodeId } }, answer: PAYLOAD(select) };
  },
  addLocation(input: { id: number; parentId: number }, select?: string): MutationSpec {
    return {
      field: 'addLocation',
      args: { id: { type: 'Int!', value: input.id }, parentId: { type: 'Int!', value: input.parentId } },
      answer: PAYLOAD(select),
    };
  },
  uploadImage(
    input: { parentId: number; file: Blob; name?: string; alt?: string; classIdentifier?: string; fieldIdentifier?: string; nameIdentifier?: string; language?: string; publish?: boolean },
    select?: string,
  ): MutationSpec {
    if (!(typeof Blob !== 'undefined' && input.file instanceof Blob)) {
      throw new TypeError('uploadImage takes the file as a Blob or a File');
    }
    return {
      field: 'uploadImage',
      args: defined({
        parentId: { type: 'Int!', value: input.parentId },
        file: { type: 'Upload!', value: input.file },
        name: { type: 'String', value: input.name },
        alt: { type: 'String', value: input.alt },
        classIdentifier: { type: 'String', value: input.classIdentifier },
        fieldIdentifier: { type: 'String', value: input.fieldIdentifier },
        nameIdentifier: { type: 'String', value: input.nameIdentifier },
        language: { type: 'String', value: input.language },
        publish: { type: 'Boolean', value: input.publish },
      }),
      answer: PAYLOAD(select),
    };
  },
  assignSection(input: { nodeId: number; sectionId: number; scope?: 'subtree' | 'object' }, select?: string): MutationSpec {
    return {
      field: 'assignSection',
      args: defined({
        nodeId: { type: 'Int!', value: input.nodeId },
        sectionId: { type: 'Int!', value: input.sectionId },
        scope: { type: 'String', value: input.scope },
      }),
      answer: PAYLOAD(select),
    };
  },
  restoreContent(input: { id: number; parentId?: number }, select?: string): MutationSpec {
    return {
      field: 'restoreContent',
      args: defined({ id: { type: 'Int!', value: input.id }, parentId: { type: 'Int', value: input.parentId } }),
      answer: PAYLOAD(select),
    };
  },
  setObjectStates(input: { id: number; states: string[] }, select?: string): MutationSpec {
    for (const state of input.states) {
      if (!/^[^/\s]+\/[^/\s]+$/.test(state)) {
        throw new TypeError(`A state is group/state by identifier, not ${state}`);
      }
    }
    return {
      field: 'setObjectStates',
      args: { id: { type: 'Int!', value: input.id }, states: { type: '[String!]!', value: input.states } },
      answer: PAYLOAD(select),
    };
  },
  createPreviewToken(input: { id: number; version?: number; language?: string; ttl?: number }): MutationSpec {
    return {
      field: 'createPreviewToken',
      args: defined({
        id: { type: 'Int!', value: input.id },
        version: { type: 'Int', value: input.version },
        language: { type: 'String', value: input.language },
        ttl: { type: 'Int', value: input.ttl },
      }),
      answer: 'token expires contentId version',
    };
  },
} as const;

/**
 * The document and variables of several mutations in one request, run one after the other by the server. Each
 * mutation gets the alias `m<index>` and its variables the prefix `m<index>_`, so two mutations of the same kind
 * never clash. Returns the `query`, the `variables`, and the `aliases` in order.
 *
 * @param specs - At least one MutationSpec.
 * @param operationName - Default `ExponentialWrite`; a GraphQL name.
 * @throws TypeError for an empty list or an operation name that is not one.
 *
 * @example
 * ```ts
 * import { buildMutation, mutations } from '@exponentialcms/write';
 *
 * const { query, variables, aliases } = buildMutation([mutations.publishDraft({ id: 312, version: 4 })], 'PublishOne');
 * const data = await client.request<Record<string, unknown>>(query, variables, { mutation: true });
 * console.log(data[aliases[0] ?? 'm0']);
 * ```
 */
export function buildMutation(specs: MutationSpec[], operationName = 'ExponentialWrite'): { query: string; variables: Record<string, unknown>; aliases: string[] } {
  if (specs.length === 0) {
    throw new TypeError('Nothing to write');
  }
  if (!/^[_A-Za-z][_0-9A-Za-z]*$/.test(operationName)) {
    throw new TypeError(`Not an operation name: ${operationName}`);
  }
  const declarations: string[] = [];
  const fields: string[] = [];
  const variables: Record<string, unknown> = {};
  const aliases: string[] = [];
  specs.forEach((spec, i) => {
    const alias = `m${i}`;
    aliases.push(alias);
    const args: string[] = [];
    for (const [name, arg] of Object.entries(spec.args)) {
      const variable = `${alias}_${name}`;
      declarations.push(`$${variable}: ${arg.type}`);
      variables[variable] = arg.value;
      args.push(`${name}: $${variable}`);
    }
    fields.push(`  ${alias}: ${spec.field}(${args.join(', ')}) { ${spec.answer} }`);
  });
  return { query: `mutation ${operationName}(${declarations.join(', ')}) {\n${fields.join('\n')}\n}`, variables, aliases };
}

/**
 * The typed mutations over one client. Each method sends one mutation (as a mutation: never retried by the client
 * unless it was told to retry mutations) and returns its payload; `batch()` sends several in one request;
 * `preview()` reads a draft by its preview token. The writer adds no rule of its own: the server checks the
 * user's policies and runs the kernel's operations with their workflows.
 *
 * @example
 * ```ts
 * import { apiKey, createClient } from '@exponentialcms/client';
 * import { ExponentialWriter } from '@exponentialcms/write';
 *
 * const writer = new ExponentialWriter(
 *   createClient({ url: 'https://www.example.com', siteaccess: 'site', auth: apiKey(process.env['EXPONENTIAL_API_KEY'] ?? 'expk_missing') }),
 * );
 * const created = await writer.createContent({ parentId: 2, classIdentifier: 'folder', fields: { name: 'News' } });
 * console.log(created.status, created.contentId, created.content?.url);
 * ```
 */
export class ExponentialWriter {
  constructor(private readonly executor: GraphQLExecutor) {}

  private async one<T>(spec: MutationSpec, options: WriteOptions | undefined): Promise<T> {
    const { query, variables, aliases } = buildMutation([spec]);
    const data = await this.executor.request<Record<string, T>>(query, variables, { mutation: true, ...(options?.signal ? { signal: options.signal } : {}) });
    return data[aliases[0] ?? 'm0'] as T;
  }

  /**
   * Creates content below a location (`content/create` for the class and language) and publishes it, or leaves a
   * draft with `publish: false`. A new object needs every required field.
   */
  createContent<TContent = DefaultContent>(input: Parameters<typeof mutations.createContent>[0], options?: WriteOptions): Promise<ContentPayload<TContent>> {
    return this.one(mutations.createContent(input, options?.select), options);
  }

  /**
   * Writes the given fields into a new version (the others keep their value) and publishes it, or leaves a draft
   * with `publish: false` (`content/edit` in the language).
   */
  updateContent<TContent = DefaultContent>(input: Parameters<typeof mutations.updateContent>[0], options?: WriteOptions): Promise<ContentPayload<TContent>> {
    return this.one(mutations.updateContent(input, options?.select), options);
  }

  /**
   * Adds a translation: a new version in `language`, copied from the main language, with the given fields over it.
   */
  translateContent<TContent = DefaultContent>(input: Parameters<typeof mutations.translateContent>[0], options?: WriteOptions): Promise<ContentPayload<TContent>> {
    return this.one(mutations.translateContent(input, options?.select), options);
  }

  /**
   * Publishes a draft version: one of the user's own, or one the user may read and edit.
   */
  publishDraft<TContent = DefaultContent>(input: Parameters<typeof mutations.publishDraft>[0], options?: WriteOptions): Promise<ContentPayload<TContent>> {
    return this.one(mutations.publishDraft(input, options?.select), options);
  }

  /**
   * Removes one location (`nodeId`) or every location of an object (`id`): to the trash unless `trash: false`
   * (`content/remove`). Exactly one of `id` and `nodeId`. The payload has no content.
   */
  deleteContent(input: Parameters<typeof mutations.deleteContent>[0], options?: Omit<WriteOptions, 'select'>): Promise<ContentPayload<never>> {
    return this.one(mutations.deleteContent(input), options);
  }

  /**
   * Moves a location below another (`content/edit` and `content/remove` of it, `content/create` below the new
   * parent).
   */
  moveContent<TContent = DefaultContent>(input: Parameters<typeof mutations.moveContent>[0], options?: WriteOptions): Promise<ContentPayload<TContent>> {
    return this.one(mutations.moveContent(input, options?.select), options);
  }

  /**
   * Hides a location and everything below it (`content/hide`).
   */
  hideContent<TContent = DefaultContent>(input: Parameters<typeof mutations.hideContent>[0], options?: WriteOptions): Promise<ContentPayload<TContent>> {
    return this.one(mutations.hideContent(input, options?.select), options);
  }

  /**
   * Reveals a hidden location and everything below it (`content/hide`).
   */
  revealContent<TContent = DefaultContent>(input: Parameters<typeof mutations.revealContent>[0], options?: WriteOptions): Promise<ContentPayload<TContent>> {
    return this.one(mutations.revealContent(input, options?.select), options);
  }

  /**
   * Places content at one more location, below `parentId` (`content/create` below it).
   */
  addLocation<TContent = DefaultContent>(input: Parameters<typeof mutations.addLocation>[0], options?: WriteOptions): Promise<ContentPayload<TContent>> {
    return this.one(mutations.addLocation(input, options?.select), options);
  }

  /**
   * Puts the content of a location into a section (`section/assign`): with `scope` `subtree` (the server's default)
   * also everything below it the user may assign, with `object` only that object.
   */
  assignSection<TContent = DefaultContent>(input: Parameters<typeof mutations.assignSection>[0], options?: WriteOptions): Promise<ContentPayload<TContent>> {
    return this.one(mutations.assignSection(input, options?.select), options);
  }

  /**
   * Restores content from the trash below its original parent, or below `parentId` (needed when the original parent
   * is gone): `content/restore` and `content/create` below the parent.
   */
  restoreContent<TContent = DefaultContent>(input: Parameters<typeof mutations.restoreContent>[0], options?: WriteOptions): Promise<ContentPayload<TContent>> {
    return this.one(mutations.restoreContent(input, options?.select), options);
  }

  /**
   * Sets object states, each as `group/state` by identifier (`review/approved`), with `state/assign`. Refused as a
   * whole when one is unknown or not allowed.
   */
  setObjectStates<TContent = DefaultContent>(input: Parameters<typeof mutations.setObjectStates>[0], options?: WriteOptions): Promise<ContentPayload<TContent>> {
    return this.one(mutations.setObjectStates(input, options?.select), options);
  }

  /**
   * Creates an image from a file (a `Blob` or `File`); the client sends it as a multipart request.
   * `classIdentifier`, `fieldIdentifier` and `nameIdentifier` choose another image class and its fields.
   */
  uploadImage<TContent = DefaultContent>(input: Parameters<typeof mutations.uploadImage>[0], options?: WriteOptions): Promise<ContentPayload<TContent>> {
    return this.one(mutations.uploadImage(input, options?.select), options);
  }

  /**
   * Makes a short-lived token to read one version (a draft) in one language with `preview()`, also without signing
   * in. `ttl` in seconds; the server caps it.
   */
  createPreviewToken(input: Parameters<typeof mutations.createPreviewToken>[0], options?: Omit<WriteOptions, 'select'>): Promise<PreviewToken> {
    return this.one(mutations.createPreviewToken(input), options);
  }

  /**
   * Several mutations in one request, run one after the other by the server; the answers come back in the same
   * order. There is no transaction across them: a mutation that fails answers null with an error, the ones before
   * it keep what they did, and the client throws an error whose `data` holds the answers that came.
   */
  async batch(specs: MutationSpec[], options?: Omit<WriteOptions, 'select'>): Promise<unknown[]> {
    const { query, variables, aliases } = buildMutation(specs, 'ExponentialBatch');
    const data = await this.executor.request<Record<string, unknown>>(query, variables, { mutation: true, ...(options?.signal ? { signal: options.signal } : {}) });
    return aliases.map((alias) => data[alias] ?? null);
  }

  /**
   * Reads the version a preview token names (the fields of `select`, default `id name url`), without signing in.
   * Sent as a query, so the client may retry it.
   */
  async preview<TContent = DefaultContent>(token: string, select = DEFAULT_SELECTION, options?: Omit<WriteOptions, 'select'>): Promise<TContent> {
    if (select.trim() === '' || !balanced(select)) {
      throw new TypeError('The selection is empty or has unbalanced braces');
    }
    const query = `query ExponentialPreview($token: String!) { preview(token: $token) { ${select} } }`;
    const data = await this.executor.request<{ preview: TContent }>(query, { token }, { mutation: false, ...(options?.signal ? { signal: options.signal } : {}) });
    return data.preview;
  }
}

/**
 * Creates a writer over a client: `createWriter(createClient({ url, auth }))`. The same as `new ExponentialWriter()`.
 *
 * @param executor - An ExponentialClient, or anything with its `request()` method.
 *
 * @example
 * ```ts
 * import { apiKey, createClient } from '@exponentialcms/client';
 * import { createWriter } from '@exponentialcms/write';
 *
 * const writer = createWriter(createClient({ url: 'https://www.example.com', auth: apiKey(process.env['EXPONENTIAL_API_KEY'] ?? 'expk_missing') }));
 * ```
 */
export function createWriter(executor: GraphQLExecutor): ExponentialWriter {
  return new ExponentialWriter(executor);
}
