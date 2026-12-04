# 12: A custom executor

**Shows:** `GraphQLExecutor`, `new ExponentialWriter(executor)`.

```bash
npm run build && npm run examples -- 12
```

The writer has no dependency. Anything with this method can carry it:

```ts
import type { GraphQLExecutor } from '@exponentialcms/write';

declare const myExecutor: GraphQLExecutor;
// request<TData>(query: string, variables?: Record<string, unknown>, options?: { mutation?: boolean; signal?: AbortSignal }): Promise<TData>
```

- The writer passes `{ mutation: true }` for every mutation and batch, and `{ mutation: false }` for `preview()`;
  honor it: never retry a call marked as a mutation.
- It passes `signal` when the call got one.
- Throw on GraphQL errors (as `@exponentialcms/client` does); the writer reads `data[alias]` and would otherwise return
  `undefined` for a failed mutation.
- An executor that is not `@exponentialcms/client` must send files (`Blob` values in the variables) as multipart
  requests itself.
