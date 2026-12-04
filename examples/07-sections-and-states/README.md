# 07: Sections and object states

**Shows:** `assignSection()` with `scope` `subtree` (the default) and `object`, `setObjectStates()`.

```bash
npm run build && npm run examples -- 07
```

- `assignSection` needs `section/assign` for the section. With `scope: 'subtree'` (the server's default) it also
  moves everything below the location that the user may assign.
- `setObjectStates` needs `state/assign` for each state. The whole call is refused when one state is unknown
  (`BAD_USER_INPUT`) or not allowed (`FORBIDDEN`). The kernel's own state groups (`ez...`) are not set here.
- Both need kernel 6.0.15 (from 2026-12-03) or later on the server.
- The writer checks the shape `group/state` (no spaces, exactly one `/`) before sending.
