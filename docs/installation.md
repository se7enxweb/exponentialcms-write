# Installation

**What this is.** How to add `@exponentialcms/write` to a project with each package manager and runtime. **When to
use it.** Setting up a project, or a runtime other than Node.js.

Quick example:

```bash
npm install @exponentialcms/write @exponentialcms/client
```

## Package managers

| Tool | Command |
|---|---|
| npm | `npm install @exponentialcms/write @exponentialcms/client` |
| pnpm | `pnpm add @exponentialcms/write @exponentialcms/client` |
| Yarn | `yarn add @exponentialcms/write @exponentialcms/client` |
| Bun | `bun add @exponentialcms/write @exponentialcms/client` |
| Deno | `deno add npm:@exponentialcms/write npm:@exponentialcms/client`, or import `npm:@exponentialcms/write` directly |

`@exponentialcms/write` has **no dependencies**, not even on the client: it needs only an object with the client's
`request()` method ([`GraphQLExecutor`](api-reference.md#graphqlexecutor)). Install `@exponentialcms/client` unless
you bring your own executor.

### From GitHub

To try commits that are not released yet, install both from GitHub:

```bash
npm install github:se7enxweb/exponentialcms-write github:se7enxweb/exponentialcms-client
pnpm add github:se7enxweb/exponentialcms-write github:se7enxweb/exponentialcms-client
yarn add @exponentialcms/write@github:se7enxweb/exponentialcms-write @exponentialcms/client@github:se7enxweb/exponentialcms-client
bun add github:se7enxweb/exponentialcms-write github:se7enxweb/exponentialcms-client
```

Both packages build themselves on install (their `prepare` scripts run `npm run build`, as npm does for every git
dependency), so `dist/` is there and both ESM and CommonJS imports work. Pin commits for reproducible builds
(`github:se7enxweb/exponentialcms-write#<commit>`). CI proves it on every push: `npm run test:install` installs the
repository as a git dependency into an empty project and imports it.

## Runtimes

| Runtime | Version | Tested in CI | Notes |
|---|---|---|---|
| Node.js | 20, 22, 24 | yes, every push | `File` and `Blob` are global (uploads) |
| Bun | 1.x | yes, every push (runtime cases over HTTP) | standard Web APIs only |
| Deno | 2.x | yes, every push (runtime cases over HTTP) | `npm:` specifiers |
| Cloudflare Workers (workerd) | current | yes, every push (runtime cases over HTTP) | keep keys in the platform's secrets |
| Vercel / Netlify edge, Deno Deploy | current | no | the writer runs anywhere the client does; keep keys in the platform's secrets |
| Browsers | current | no | only with a **visitor's own OAuth token**; never a key that may write |

The runtime cases send real mutations, multipart uploads of a `File` and a `Blob`, timeouts and aborts with each
runtime's own `fetch`, `FormData` and `AbortSignal` to a test server. "No" means the package uses nothing but standard JavaScript (the writer itself) and standard Web APIs (the client),
which these runtimes provide, but CI does not run there.

## Module formats

| Import | Resolves to |
|---|---|
| `import { createWriter } from '@exponentialcms/write'` | `dist/esm/index.js` with types |
| `const { createWriter } = require('@exponentialcms/write')` | `dist/cjs/index.js` with types |

`sideEffects: false`: a bundle that imports only `mutations` and `buildMutation` leaves the class out.

## TypeScript settings

Works with `moduleResolution` `node16`, `nodenext` or `bundler`, `strict` on. `lib` should include `DOM` (or the
runtime's Web types) for `Blob`, `File` and `AbortSignal`.

## Checking the installation

```bash
node --input-type=module -e "import('@exponentialcms/write').then(m => console.log(m.buildMutation([m.mutations.hideContent({ nodeId: 1 })]).query))"
```
