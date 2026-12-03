# AGENTS.md block

Replace `<version>` with the Weave.js version of the project. Write it between these markers; replace only a previous block.

```md
<!-- BEGIN:weave-agent-rules -->
## Weave.js

This project uses Weave.js <version> (`@inditextech/weave-sdk`). What you remember about Weave.js is likely out of date.
Before writing Weave.js code, read the documentation of this version instead of relying on memory:

- Use the Weave.js Docs MCP tools when they are available: `search_docs`, `get_page`, `get_symbol`, `list_deprecated`, `release_notes`.
- Otherwise read the pages of this version at `https://inditextech.github.io/weavejs/<version>/_agent/pages/<module>/<page>.md`.
  The pages of a version are listed in `https://inditextech.github.io/weavejs/<version>/llms.txt`.
- Do not use APIs marked deprecated.
- After writing or changing Weave.js code, run the project's type check or build and fix every error before you finish. Do not guess a signature: look it up with `get_symbol` or in the installed `.d.ts`.
- Keep every `@inditextech/weave-*` package on the same version, and keep the pinned `konva`, `yjs` and React versions.
- Workflow skills: `npx skills add InditexTech/weavejs@<version> --skill 'weave-*'`.
<!-- END:weave-agent-rules -->
```
