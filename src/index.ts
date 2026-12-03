/**
 * @exponentialcms/write: the typed mutations of Exponential's GraphQL API.
 *
 *   import { createClient, apiKey } from '@exponentialcms/client';
 *   import { createWriter } from '@exponentialcms/write';
 *   const writer = createWriter(createClient({ url, auth: apiKey(process.env.EXPONENTIAL_API_KEY!) }));
 *   const { status, contentId } = await writer.createContent({ parentId: 2, classIdentifier: 'folder', fields: { name: 'News' } });
 */
export { buildMutation, createWriter, ExponentialWriter, mutations, toFieldInputs } from './writer.js';
export type { ContentPayload, DefaultContent, FieldInput, Fields, GraphQLExecutor, MutationSpec, MutationStatus, PreviewToken, WriteOptions } from './writer.js';
