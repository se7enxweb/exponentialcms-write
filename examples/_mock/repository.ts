/**
 * An in-memory Exponential for the examples: it executes the mutations @exponentialcms/write sends (and the queries
 * `preview(token:)` and `content(remoteId:)`) the way the server answers them, with a small content tree, drafts,
 * a trash, sections, object states, preview tokens, an approval workflow and a few policy rules. It is part of the
 * examples, not of the package: copy it into your own tests, or drop `fetch: site.fetch` to talk to a real site.
 *
 * What it does not do: validate queries against a schema, or answer only the selected fields (`content` always has
 * id, name, url, classIdentifier, language and every field written).
 */
import { mockSite, type MockReply, type MockRequest, type MockSite } from './site.js';

export interface MockObject {
  id: number;
  remoteId: string;
  classIdentifier: string;
  mainNodeId: number;
  nodeIds: number[];
  sectionId: number;
  states: string[];
  /** Published fields per language. */
  published: Record<string, Record<string, string>> | null;
  /** Every version: its number, status, language and fields. */
  versions: { version: number; status: 'PUBLISHED' | 'DRAFT' | 'PENDING' | 'ARCHIVED'; language: string; fields: Record<string, string> }[];
  trashed: boolean;
  originalParentId: number;
}

export interface RepositoryOptions {
  /** Classes whose publish an approval workflow holds (answers PENDING). */
  approvalClasses?: string[];
  /** Classes whose publish a workflow cancels (answers CANCELLED). */
  cancelledClasses?: string[];
  /** Required fields per class: a new object without them is BAD_USER_INPUT. */
  requiredFields?: Record<string, string[]>;
  /** Node ids below which the signed-in user may not create (FORBIDDEN). */
  forbiddenParents?: number[];
  /** Mutations off (MutationsEnabled=disabled): every mutation answers DISABLED. */
  readOnly?: boolean;
  /** Answer the first `n` requests with 503 (a deploy of the CMS). */
  unavailable?: number;
}

export interface MockRepository extends MockSite {
  objects: Map<number, MockObject>;
  nodes: Map<number, { id: number; parentId: number; objectId: number; hidden: boolean }>;
  uploads: { name: string; type: string; size: number }[];
}

type Args = Record<string, unknown>;
class Failure extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
  }
}

const SECTIONS = new Set([1, 2, 3, 6]);
const STATES = new Set(['review/draft', 'review/approved', 'review/rejected', 'visibility/public', 'visibility/members']);

/** Creates the repository with a home node (2), a folder "News" (object 58, node 60) and an article (312, node 868). */
export function mockRepository(options: RepositoryOptions = {}): MockRepository {
  const objects = new Map<number, MockObject>();
  const nodes = new Map<number, { id: number; parentId: number; objectId: number; hidden: boolean }>();
  const uploads: { name: string; type: string; size: number }[] = [];
  const tokens = new Map<string, { id: number; version: number; language: string; expires: number }>();
  let nextObject = 59338;
  let nextNode = 57446;
  let unavailable = options.unavailable ?? 0;

  const add = (id: number, nodeId: number, parentId: number, classIdentifier: string, fields: Record<string, string>): void => {
    objects.set(id, {
      id, remoteId: `remote-${id}`, classIdentifier, mainNodeId: nodeId, nodeIds: [nodeId], sectionId: 1, states: ['review/approved'],
      published: { 'eng-US': fields }, versions: [{ version: 1, status: 'PUBLISHED', language: 'eng-US', fields }], trashed: false, originalParentId: parentId,
    });
    nodes.set(nodeId, { id: nodeId, parentId, objectId: id, hidden: false });
  };
  add(1, 2, 1, 'folder', { name: 'Home' });
  add(58, 60, 2, 'folder', { name: 'News' });
  add(312, 868, 60, 'ng_article', { title: 'Ten minutes of mobility', intro: 'Stand up.' });

  const nameOf = (fields: Record<string, string>): string => fields['name'] ?? fields['title'] ?? 'Untitled';
  const urlOf = (nodeId: number): string => {
    const parts: string[] = [];
    for (let n = nodes.get(nodeId); n && n.id !== 2; n = nodes.get(n.parentId)) {
      const o = objects.get(n.objectId);
      parts.unshift(nameOf(o?.published?.['eng-US'] ?? o?.versions[0]?.fields ?? {}).toLowerCase().replace(/[^a-z0-9]+/g, '-'));
    }
    return '/' + parts.join('/');
  };
  const content = (o: MockObject, version?: number): Record<string, unknown> => {
    const v = version === undefined ? undefined : o.versions.find((x) => x.version === version);
    const fields = v?.fields ?? o.published?.['eng-US'] ?? Object.values(o.published ?? {})[0] ?? o.versions[0]?.fields ?? {};
    return { id: o.id, name: nameOf(fields), url: o.trashed ? null : urlOf(o.mainNodeId), classIdentifier: o.classIdentifier, language: v?.language ?? 'eng-US', ...fields };
  };
  const object = (id: unknown): MockObject => {
    const o = objects.get(Number(id));
    if (!o || o.trashed) throw new Failure('NOT_FOUND', `No content with id ${String(id)}.`);
    return o;
  };
  const node = (id: unknown): { id: number; parentId: number; objectId: number; hidden: boolean } => {
    const n = nodes.get(Number(id));
    if (!n) throw new Failure('NOT_FOUND', `No location with id ${String(id)}.`);
    return n;
  };
  const fieldsOf = (list: unknown): Record<string, string> => {
    const out: Record<string, string> = {};
    for (const f of (list as { identifier: string; value?: string; format?: string; upload?: unknown }[]) ?? []) {
      if (f.format === 'HTML') out[f.identifier] = f.value ?? '';
      else if (f.format === 'TEXT') out[f.identifier] = (f.value ?? '').split(/\n\s*\n/).map((p) => `<p>${p}</p>`).join('');
      else if ('upload' in f) out[f.identifier] = '[uploaded file]';
      else out[f.identifier] = f.value ?? '';
    }
    return out;
  };
  const publishStatus = (o: MockObject): 'PUBLISHED' | 'PENDING' | 'CANCELLED' => {
    if (options.cancelledClasses?.includes(o.classIdentifier)) return 'CANCELLED';
    if (options.approvalClasses?.includes(o.classIdentifier)) return 'PENDING';
    return 'PUBLISHED';
  };
  const writeVersion = (o: MockObject, language: string, fields: Record<string, string>, publish: boolean): Record<string, unknown> => {
    const base = o.published?.[language] ?? o.published?.['eng-US'] ?? {};
    const version = Math.max(...o.versions.map((v) => v.version)) + 1;
    const entry = { version, status: 'DRAFT' as MockObject['versions'][number]['status'], language, fields: { ...base, ...fields } };
    o.versions.push(entry);
    if (!publish) return { status: 'DRAFT', contentId: o.id, nodeId: o.mainNodeId, version, content: content(o, version) };
    return publishVersion(o, version);
  };
  const publishVersion = (o: MockObject, version: number): Record<string, unknown> => {
    const v = o.versions.find((x) => x.version === version);
    if (!v || v.status === 'PUBLISHED' || v.status === 'ARCHIVED') throw new Failure('NOT_FOUND', `No draft ${version} of content ${o.id}.`);
    const status = publishStatus(o);
    if (status === 'PUBLISHED') {
      for (const other of o.versions) if (other.status === 'PUBLISHED' && other.language === v.language) other.status = 'ARCHIVED';
      v.status = 'PUBLISHED';
      o.published = { ...(o.published ?? {}), [v.language]: v.fields };
    } else if (status === 'PENDING') {
      v.status = 'PENDING';
    }
    return { status, contentId: o.id, nodeId: o.mainNodeId, version, content: content(o, version) };
  };
  const done = (o: MockObject, status = 'DONE'): Record<string, unknown> => ({ status, contentId: o.id, nodeId: o.mainNodeId, version: null, content: content(o) });

  const run: Record<string, (a: Args, request: MockRequest, alias: string) => unknown> = {
    createContent(a) {
      const parent = node(a['parentId']);
      if (options.forbiddenParents?.includes(parent.id)) throw new Failure('FORBIDDEN', 'You may not create content here.');
      const classIdentifier = String(a['classIdentifier']);
      const fields = fieldsOf(a['fields']);
      for (const required of options.requiredFields?.[classIdentifier] ?? []) {
        if (!fields[required]) throw new Failure('BAD_USER_INPUT', `The field ${required} is required.`);
      }
      const id = nextObject++;
      const nodeId = nextNode++;
      const o: MockObject = {
        id, remoteId: typeof a['remoteId'] === 'string' ? a['remoteId'] : `remote-${id}`, classIdentifier, mainNodeId: nodeId, nodeIds: [nodeId], sectionId: 1, states: [],
        published: null, versions: [{ version: 1, status: 'DRAFT', language: typeof a['language'] === 'string' ? a['language'] : 'eng-US', fields }], trashed: false, originalParentId: parent.id,
      };
      objects.set(id, o);
      nodes.set(nodeId, { id: nodeId, parentId: parent.id, objectId: id, hidden: false });
      if (a['publish'] === false) return { status: 'DRAFT', contentId: id, nodeId, version: 1, content: content(o, 1) };
      return publishVersion(o, 1);
    },
    updateContent(a) {
      const o = object(a['id']);
      return writeVersion(o, typeof a['language'] === 'string' ? a['language'] : 'eng-US', fieldsOf(a['fields']), a['publish'] !== false);
    },
    translateContent(a) {
      const o = object(a['id']);
      return writeVersion(o, String(a['language']), fieldsOf(a['fields']), a['publish'] !== false);
    },
    publishDraft(a) {
      return publishVersion(object(a['id']), Number(a['version']));
    },
    deleteContent(a) {
      const trash = a['trash'] !== false;
      if (a['nodeId'] !== undefined) {
        const n = node(a['nodeId']);
        if (n.parentId === 1 || n.id === 2) throw new Failure('FORBIDDEN', 'A top-level location is never removed.');
        const o = object(n.objectId);
        if (o.nodeIds.length > 1) {
          o.nodeIds = o.nodeIds.filter((x) => x !== n.id);
          nodes.delete(n.id);
          if (o.mainNodeId === n.id) o.mainNodeId = o.nodeIds[0] ?? o.mainNodeId;
          return { status: 'DONE', contentId: o.id, nodeId: n.id, version: null };
        }
      }
      const o = a['id'] !== undefined ? object(a['id']) : object(node(a['nodeId']).objectId);
      if (trash) {
        o.trashed = true;
        o.originalParentId = nodes.get(o.mainNodeId)?.parentId ?? 2;
        return { status: 'TRASHED', contentId: o.id, nodeId: o.mainNodeId, version: null };
      }
      objects.delete(o.id);
      for (const n of o.nodeIds) nodes.delete(n);
      return { status: 'DELETED', contentId: o.id, nodeId: o.mainNodeId, version: null };
    },
    moveContent(a) {
      const n = node(a['nodeId']);
      const target = node(a['newParentId']);
      if (options.forbiddenParents?.includes(target.id)) throw new Failure('FORBIDDEN', 'You may not move content there.');
      n.parentId = target.id;
      return done(object(n.objectId));
    },
    hideContent(a) {
      const n = node(a['nodeId']);
      n.hidden = true;
      return done(object(n.objectId));
    },
    revealContent(a) {
      const n = node(a['nodeId']);
      n.hidden = false;
      return done(object(n.objectId));
    },
    addLocation(a) {
      const o = object(a['id']);
      const parent = node(a['parentId']);
      const nodeId = nextNode++;
      nodes.set(nodeId, { id: nodeId, parentId: parent.id, objectId: o.id, hidden: false });
      o.nodeIds.push(nodeId);
      return { ...done(o), nodeId };
    },
    assignSection(a) {
      const n = node(a['nodeId']);
      if (!SECTIONS.has(Number(a['sectionId']))) throw new Failure('BAD_USER_INPUT', `No section ${String(a['sectionId'])}.`);
      const scope = a['scope'] ?? 'subtree';
      if (scope !== 'subtree' && scope !== 'object') throw new Failure('BAD_USER_INPUT', 'scope is subtree or object.');
      const changed = scope === 'object' ? [n.objectId] : [...nodes.values()].filter((x) => x.id === n.id || isBelow(x.id, n.id)).map((x) => x.objectId);
      for (const id of changed) {
        const o = objects.get(id);
        if (o) o.sectionId = Number(a['sectionId']);
      }
      return done(object(n.objectId));
    },
    setObjectStates(a) {
      const o = object(a['id']);
      const states = a['states'] as string[];
      const unknown = states.find((s) => !STATES.has(s));
      if (unknown) throw new Failure('BAD_USER_INPUT', `No object state ${unknown}.`);
      for (const s of states) {
        const group = s.split('/')[0];
        o.states = [...o.states.filter((x) => x.split('/')[0] !== group), s];
      }
      return done(o);
    },
    restoreContent(a) {
      const o = objects.get(Number(a['id']));
      if (!o || !o.trashed) throw new Failure('NOT_FOUND', `No content ${String(a['id'])} in the trash.`);
      const parentId = a['parentId'] === undefined ? o.originalParentId : Number(a['parentId']);
      if (!nodes.has(parentId)) throw new Failure('BAD_USER_INPUT', 'The original parent is gone: name a parentId.');
      o.trashed = false;
      const n = nodes.get(o.mainNodeId);
      if (n) n.parentId = parentId;
      return { ...done(o, 'PUBLISHED'), version: Math.max(...o.versions.map((v) => v.version)) };
    },
    uploadImage(a, request, alias) {
      const file = request.files.get(`variables.${alias}_file`);
      if (!file) throw new Failure('BAD_USER_INPUT', 'The file is missing.');
      uploads.push({ name: file instanceof File ? file.name : 'upload', type: file.type, size: file.size });
      const name = typeof a['name'] === 'string' ? a['name'] : file instanceof File ? file.name.replace(/\.[^.]+$/, '') : 'Image';
      const create = run['createContent'];
      if (!create) throw new Failure('INTERNAL', 'createContent is missing.');
      return create(
        {
          parentId: a['parentId'],
          classIdentifier: a['classIdentifier'] ?? 'image',
          fields: [
            { identifier: typeof a['nameIdentifier'] === 'string' ? a['nameIdentifier'] : 'name', value: name },
            { identifier: typeof a['fieldIdentifier'] === 'string' ? a['fieldIdentifier'] : 'image', value: `${file.size} bytes, alt "${String(a['alt'] ?? '')}"` },
          ],
          publish: a['publish'],
        },
        request,
        alias,
      );
    },
    createPreviewToken(a) {
      const o = object(a['id']);
      const version = a['version'] === undefined ? Math.max(...o.versions.map((v) => v.version)) : Number(a['version']);
      if (!o.versions.some((v) => v.version === version)) throw new Failure('NOT_FOUND', `No version ${version}.`);
      const ttl = Math.min(Number(a['ttl'] ?? 3600), 86_400);
      const token = `exp1.${Buffer.from(JSON.stringify({ o: o.id, v: version })).toString('base64url')}.${Math.random().toString(36).slice(2, 10)}`;
      const expires = Date.now() + ttl * 1000;
      tokens.set(token, { id: o.id, version, language: typeof a['language'] === 'string' ? a['language'] : 'eng-US', expires });
      return { token, expires: new Date(expires).toISOString(), contentId: o.id, version };
    },
  };
  const isBelow = (nodeId: number, ancestor: number): boolean => {
    for (let n = nodes.get(nodeId); n && n.id !== n.parentId; n = nodes.get(n.parentId)) if (n.parentId === ancestor) return true;
    return false;
  };

  const handle = (request: MockRequest): MockReply => {
    if (unavailable > 0) {
      unavailable--;
      return { status: 503, text: 'Service Unavailable' };
    }
    const query = request.query ?? '';
    const variables = request.variables ?? {};
    if (/^\s*mutation\b/.test(query)) {
      if (options.readOnly) return { errors: [{ message: 'Mutations are switched off in this siteaccess.', extensions: { code: 'DISABLED' } }] };
      if (!request.headers.get('Authorization')) return { data: null, errors: [{ message: 'Sign in to change content.', extensions: { code: 'FORBIDDEN' } }] };
      const data: Record<string, unknown> = {};
      const errors: NonNullable<MockReply['errors']> = [];
      for (const m of query.matchAll(/^\s*(m\d+): (\w+)\(/gm)) {
        const [, alias = '', field = ''] = m;
        const args: Args = {};
        for (const [k, v] of Object.entries(variables)) if (k.startsWith(`${alias}_`)) args[k.slice(alias.length + 1)] = v;
        try {
          const fn = run[field];
          if (!fn) throw new Failure('VALIDATION', `Cannot query field "${field}" on type "Mutation".`);
          data[alias] = fn(args, request, alias);
        } catch (error) {
          if (!(error instanceof Failure)) throw error;
          data[alias] = null;
          errors.push({ message: error.message, path: [alias], extensions: { code: error.code } });
        }
      }
      return errors.length > 0 ? { data, errors } : { data };
    }
    if (/preview\(token:/.test(query)) {
      const t = tokens.get(String(variables['token']));
      if (!t || t.expires < Date.now()) return { data: { preview: null }, errors: [{ message: 'The preview token is not valid.', path: ['preview'], extensions: { code: 'FORBIDDEN' } }] };
      const o = objects.get(t.id);
      return { data: { preview: o ? content(o, t.version) : null } };
    }
    if (/content\(remoteId:/.test(query)) {
      const o = [...objects.values()].find((x) => x.remoteId === variables['remoteId'] && !x.trashed);
      return { data: { content: o ? content(o) : null } };
    }
    return { errors: [{ message: 'The mock repository answers the writer\'s mutations, preview(token:) and content(remoteId:) only.', extensions: { code: 'VALIDATION' } }] };
  };

  const site = mockSite({ fallback: handle });
  return { ...site, objects, nodes, uploads };
}
