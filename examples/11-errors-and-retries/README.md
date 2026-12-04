# 11: Errors, workflows and retries

**Shows:** the server codes a mutation can answer, `PENDING` and `CANCELLED` statuses, that mutations are not
retried, and `WriteOptions.signal`.

```bash
npm run build && npm run examples -- 11
```

| Case | You get |
|---|---|
| anonymous request (`AnonymousMutations=disabled`) | `ExponentialGraphQLError` `FORBIDDEN` |
| key without `graphql:write`, or policies refuse it | `FORBIDDEN` |
| content not there, or not readable by the user | `NOT_FOUND` |
| a wrong argument, a missing required field, an unknown state | `BAD_USER_INPUT` |
| mutations off in the siteaccess | `DISABLED` |
| an approval workflow holds the publish | status `PENDING` (no error) |
| a workflow cancels it | status `CANCELLED` (no error) |
| 502/503/504, network error, timeout | thrown at once: a mutation is never retried unless `retryMutations` |
| your signal aborts | `ExponentialAbortError` |

The mock decides `BAD_USER_INPUT` for a required field and `FORBIDDEN` for a parent from its options; on a real site
the class definition and the user's roles decide.
