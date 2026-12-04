/**
 * The mutations of Exponential's GraphQL API, typed: each runs the kernel's own operations under the policies of
 * the user the request signs in as (an API key needs graphql:write), with the workflows that hang on them.
 *
 * The writer needs only something that sends a GraphQL request: an ExponentialClient of @exponentialcms/client, or
 * any object with the same request() method.
 */

/** What the writer needs of a client (ExponentialClient of @exponentialcms/client has it). */
export interface GraphQLExecutor {
  request<TData = unknown>(query: string, variables?: Record<string, unknown>, options?: { mutation?: boolean; signal?: AbortSignal }): Promise<TData>;
}

/** A field written by its attribute identifier: the value in the string format of its datatype. */
export interface FieldInput {
  identifier: string;
  value?: string;
  /** RAW (default), TEXT or HTML: TEXT and HTML for rich text (ezxmltext) only. */
  format?: 'RAW' | 'TEXT' | 'HTML';
  /** The file of a file field (ezimage, ezbinaryfile, ezmedia): a Blob or File; the client sends the request multipart. */
  upload?: Blob;
}

/** Fields as a list of FieldInput, or as an object of attribute identifier => value (RAW). */
export type Fields = FieldInput[] | Record<string, string | number | boolean>;

export type MutationStatus = 'PUBLISHED' | 'DRAFT' | 'PENDING' | 'CANCELLED' | 'DONE' | 'TRASHED' | 'DELETED';

/** The answer of every content mutation. `content` has the fields the selection asked for. */
export interface ContentPayload<TContent = DefaultContent> {
  status: MutationStatus;
  contentId: number | null;
  nodeId: number | null;
  version: number | null;
  content: TContent | null;
}

export interface DefaultContent {
  id: number;
  name: string;
  url: string | null;
}

export interface PreviewToken {
  token: string;
  /** ISO 8601. */
  expires: string;
  contentId: number;
  version: number;
}

export interface WriteOptions {
  /** The fields of `content` to answer (GraphQL selection, default `id name url`). */
  select?: string;
  signal?: AbortSignal;
}

const DEFAULT_SELECTION = 'id name url';

/** Turns Fields into FieldInput[]; refuses an identifier that is not one. */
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

/** One mutation of a batch: its root field, its arguments with their GraphQL types, and what it answers. */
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

/** The mutations, as specs (for batch()) and as methods (each one request). */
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

/** A document and its variables for several mutations, run one after the other in one request. */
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

/** The mutations of one client. */
export class ExponentialWriter {
  constructor(private readonly executor: GraphQLExecutor) {}

  private async one<T>(spec: MutationSpec, options: WriteOptions | undefined): Promise<T> {
    const { query, variables, aliases } = buildMutation([spec]);
    const data = await this.executor.request<Record<string, T>>(query, variables, { mutation: true, ...(options?.signal ? { signal: options.signal } : {}) });
    return data[aliases[0] ?? 'm0'] as T;
  }

  createContent<TContent = DefaultContent>(input: Parameters<typeof mutations.createContent>[0], options?: WriteOptions): Promise<ContentPayload<TContent>> {
    return this.one(mutations.createContent(input, options?.select), options);
  }

  updateContent<TContent = DefaultContent>(input: Parameters<typeof mutations.updateContent>[0], options?: WriteOptions): Promise<ContentPayload<TContent>> {
    return this.one(mutations.updateContent(input, options?.select), options);
  }

  translateContent<TContent = DefaultContent>(input: Parameters<typeof mutations.translateContent>[0], options?: WriteOptions): Promise<ContentPayload<TContent>> {
    return this.one(mutations.translateContent(input, options?.select), options);
  }

  publishDraft<TContent = DefaultContent>(input: Parameters<typeof mutations.publishDraft>[0], options?: WriteOptions): Promise<ContentPayload<TContent>> {
    return this.one(mutations.publishDraft(input, options?.select), options);
  }

  deleteContent(input: Parameters<typeof mutations.deleteContent>[0], options?: Omit<WriteOptions, 'select'>): Promise<ContentPayload<never>> {
    return this.one(mutations.deleteContent(input), options);
  }

  moveContent<TContent = DefaultContent>(input: Parameters<typeof mutations.moveContent>[0], options?: WriteOptions): Promise<ContentPayload<TContent>> {
    return this.one(mutations.moveContent(input, options?.select), options);
  }

  hideContent<TContent = DefaultContent>(input: Parameters<typeof mutations.hideContent>[0], options?: WriteOptions): Promise<ContentPayload<TContent>> {
    return this.one(mutations.hideContent(input, options?.select), options);
  }

  revealContent<TContent = DefaultContent>(input: Parameters<typeof mutations.revealContent>[0], options?: WriteOptions): Promise<ContentPayload<TContent>> {
    return this.one(mutations.revealContent(input, options?.select), options);
  }

  addLocation<TContent = DefaultContent>(input: Parameters<typeof mutations.addLocation>[0], options?: WriteOptions): Promise<ContentPayload<TContent>> {
    return this.one(mutations.addLocation(input, options?.select), options);
  }

  /** Puts the content of a location (with scope subtree, the default: and below it) into a section (section/assign). */
  assignSection<TContent = DefaultContent>(input: Parameters<typeof mutations.assignSection>[0], options?: WriteOptions): Promise<ContentPayload<TContent>> {
    return this.one(mutations.assignSection(input, options?.select), options);
  }

  /** Restores content from the trash, below its original parent or parentId (content/restore). */
  restoreContent<TContent = DefaultContent>(input: Parameters<typeof mutations.restoreContent>[0], options?: WriteOptions): Promise<ContentPayload<TContent>> {
    return this.one(mutations.restoreContent(input, options?.select), options);
  }

  /** Sets object states, each group/state by identifier (state/assign). */
  setObjectStates<TContent = DefaultContent>(input: Parameters<typeof mutations.setObjectStates>[0], options?: WriteOptions): Promise<ContentPayload<TContent>> {
    return this.one(mutations.setObjectStates(input, options?.select), options);
  }

  /** Creates an image from a file (multipart request; the client of @exponentialcms/client sends it). */
  uploadImage<TContent = DefaultContent>(input: Parameters<typeof mutations.uploadImage>[0], options?: WriteOptions): Promise<ContentPayload<TContent>> {
    return this.one(mutations.uploadImage(input, options?.select), options);
  }

  createPreviewToken(input: Parameters<typeof mutations.createPreviewToken>[0], options?: Omit<WriteOptions, 'select'>): Promise<PreviewToken> {
    return this.one(mutations.createPreviewToken(input), options);
  }

  /**
   * Several mutations in one request, run one after the other by the server. The answers come in the same order. A
   * mutation that fails answers null and an error; the ones before it keep what they did (no transaction across
   * them), so the client throws with the partial data in the error.
   */
  async batch(specs: MutationSpec[], options?: Omit<WriteOptions, 'select'>): Promise<unknown[]> {
    const { query, variables, aliases } = buildMutation(specs, 'ExponentialBatch');
    const data = await this.executor.request<Record<string, unknown>>(query, variables, { mutation: true, ...(options?.signal ? { signal: options.signal } : {}) });
    return aliases.map((alias) => data[alias] ?? null);
  }

  /** Reads the version a preview token names, without signing in (the fields of `select`). */
  async preview<TContent = DefaultContent>(token: string, select = DEFAULT_SELECTION, options?: Omit<WriteOptions, 'select'>): Promise<TContent> {
    if (select.trim() === '' || !balanced(select)) {
      throw new TypeError('The selection is empty or has unbalanced braces');
    }
    const query = `query ExponentialPreview($token: String!) { preview(token: $token) { ${select} } }`;
    const data = await this.executor.request<{ preview: TContent }>(query, { token }, { mutation: false, ...(options?.signal ? { signal: options.signal } : {}) });
    return data.preview;
  }
}

export function createWriter(executor: GraphQLExecutor): ExponentialWriter {
  return new ExponentialWriter(executor);
}
