# Authentication and permissions

**What this is.** Who may write through `@exponentialcms/write`, how a request signs in, which scope and policies each
mutation needs, and how workflows and the audit log see it. **When to use it.** Before the first write, and whenever a
mutation is refused.

Quick example, a writer for a server process:

```ts
import { apiKey, createClient } from '@exponentialcms/client';
import { createWriter } from '@exponentialcms/write';

const writer = createWriter(createClient({
  url: 'https://www.example.com',
  siteaccess: 'site',
  auth: apiKey(process.env['EXPONENTIAL_API_KEY'] ?? 'expk_missing'), // scopes graphql:read and graphql:write
}));
```

## The writer adds no rule of its own

Every check happens on the server. The writer only builds requests; the client signs them. Nothing here gets around a
permission, and nothing here needs to be trusted for security.

## Signing in

| Credential | Use it for | Needs |
|---|---|---|
| a personal API key (`apiKey`) | imports, sync jobs, CI, a back end that writes on behalf of the site | scopes `graphql:read` **and** `graphql:write`; the owner's policies |
| a user's OAuth token (`bearerToken`) | an editor tool, a member area where people write their own content | the user's own policies |
| anonymous | nothing, by default | `AnonymousMutations=enabled` on the server, then the role *Anonymous* decides; a schema extension may open single operations (a newsletter sign-up) |

Make a key that may write: `./console exp:graphql:enable --siteaccess=site --key-for=importer --mutations --apply`,
or My account > API access with the scope *Write content through GraphQL* (`graphql:write`) as well as read.

## Policies per mutation

| Method | Server checks |
|---|---|
| `createContent` | `content/create` below the parent, for the class and the language |
| `updateContent` | `content/edit` of the object, in the language |
| `translateContent` | `content/edit` in the new language |
| `publishDraft` | the draft is the user's own, or the user may read and edit it |
| `deleteContent` | `content/remove` of every location it removes; a top-level location is never removed |
| `moveContent` | `content/edit` and `content/remove` of the location, `content/create` below the new parent |
| `hideContent`, `revealContent` | `content/hide` |
| `addLocation` | `content/create` below the new parent |
| `assignSection` | `section/assign` for the section, for each object it changes |
| `setObjectStates` | `state/assign` for each state |
| `restoreContent` | `content/restore` and `content/create` below the parent |
| `uploadImage` | as `createContent` for the image class |
| `createPreviewToken` | reading that version (a draft of the user's own, or `content/versionread`) |
| `preview` | nothing: the token is the permission |

Content the user may not **read** answers `NOT_FOUND` (as a query answers it `null`); content the user may read but
not **change** answers `FORBIDDEN`. Classes and fields the schema hides (user accounts, passwords,
`HiddenFieldList[]`) are never written, whoever asks.

## Workflows

Mutations run the kernel's own operations: `content/publish`, `content/delete`, `content/move`, `content/hide`,
`content/addlocation`, `content/updatesection`, `content/updateobjectstate`. The workflows hung on them run as in the
administration:

| Workflow outcome | `status` |
|---|---|
| approval needed | `PENDING`: the version waits for an approver; nothing is published yet |
| cancelled | `CANCELLED` |
| passed | `PUBLISHED` / `DONE` / ... |

`PENDING` and `CANCELLED` are **not errors**: check `status`.

## The audit log

Every mutation is recorded on the server as `content.graphql.mutation`: the mutation, how the request signed in, its
request id, the API key, the identifiers of the fields written (never their values), the status and the ids it
changed. A refused one is `content.graphql.mutation.failed` with the reason (`anonymous`, `scope`, `forbidden`,
`not_found`, `bad_user_input` ...). Give every integration its own key so the log tells them apart.

## Read-only siteaccesses

`MutationsEnabled=disabled` in a siteaccess removes the `Mutation` type there: every write answers `DISABLED`. A
typical set-up has a read-only public siteaccess and a writable one for imports and editors; point the writer's
client at the writable one (`siteaccess`).

## Keys that write, safely

- one key per integration, owned by a user whose roles allow exactly what it does (a subtree, a class);
- limited to the siteaccess it writes in (`--key-siteaccess`);
- in a secret store, never in a repository or a browser;
- rotate by making the new key, deploying it, then revoking the old one.

More: [security.md](security.md). The server's own documentation: `doc/eng-us/features/6.0/graphql.md`, "Mutations".
