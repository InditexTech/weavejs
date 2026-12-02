# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring the codebase.

Layout: **single-context**. One `CONTEXT.md` and one `docs/adr/` at the repo root.

## Before exploring, read these

- **`CONTEXT.md`** at the repo root: the project's domain language.
- **`docs/adr/`**: architectural decisions that touch the area you are about to work in.

The public documentation glossary (`docs/src/modules/main/pages/glossary.adoc`) and architecture page are the user-facing counterpart; `CONTEXT.md` is the contributor-facing vocabulary.

## Use the glossary's vocabulary

When your output names a domain concept (issue title, refactor proposal, test name), use the term as defined in `CONTEXT.md`. Do not drift to synonyms.

If the concept you need is not in the glossary yet, either you are inventing language the project does not use (reconsider) or there is a real gap (add it to `CONTEXT.md`).

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding.
