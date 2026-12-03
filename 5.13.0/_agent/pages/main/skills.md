# Skills

Source: https://inditextech.github.io/weavejs/5.13.0/main/skills/

The Weave.js skills are short procedures for the tasks that agents get wrong most often. A skill describes the steps and what to check; the facts, such as versions, class names and signatures, come from the documentation of your version, through the [Weave.js Docs MCP](weave-docs-mcp.md) or the [published Markdown](use-with-ai.md#published-markdown).

## Install

The skills live in the Weave.js repository and are installed with the [skills CLI](https://github.com/vercel-labs/skills), which needs Node.js `22.20.0` or later. Install them in your project, pinned to the release you use. The command copies them into `.agents/skills`, which OpenCode, Codex and GitHub Copilot CLI read, adds a link in `.claude/skills` for Claude Code, and writes a `skills-lock.json`:

```bash
npx skills add InditexTech/weavejs@5.13.0 --skill 'weave-*'
```

| Skill | Use it to |
| --- | --- |
| `weave-quickstart` | Set up a new local Weave.js app. |
| `weave-custom-node` | Create a custom node. |
| `weave-upgrade` | Upgrade between Weave.js versions. |
| `weave-debug-sync` | Diagnose store and synchronization problems. |
| `weave-ssr-export` | Render and export a room on the server. |

## Use them

Name the skill in your prompt, because agents do not always pick one on their own. For example:

```text
Use the weave-upgrade skill to move this project to the latest Weave.js version.
```

To update the skills, run the install command again with the version you now use.
