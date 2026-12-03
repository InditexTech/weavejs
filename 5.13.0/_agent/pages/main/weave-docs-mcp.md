# Weave.js Docs MCP

Source: https://inditextech.github.io/weavejs/5.13.0/main/weave-docs-mcp/

The Weave.js Docs MCP is a small local server that your AI coding agent can call to look things up: documentation pages of the Weave.js version your project uses, the exact signature of an exported class, what is deprecated, and what changed between releases. With it, the agent reads the real documentation before it writes Weave.js code, instead of relying on memory that is usually older than the version you installed.

It only serves documentation: it does not connect to a room or read or change a canvas. It runs on your machine and talks to the agent over standard input and output. There is no hosted service and no telemetry. The only network requests are for documentation files from this site, which are cached.

## Tools

| Tool | What the agent gets |
| --- | --- |
| `search_docs` | The best matching pages of your version, with a snippet. |
| `get_page` | A documentation page as Markdown, with its code blocks. |
| `get_symbol` | The declaration of an exported class, type or constant from the types installed in your project, and the pages that document it. |
| `list_deprecated` | The deprecated APIs of your version, with the replacement when one is named. |
| `release_notes` | The release notes of the versions after yours, or between two versions you name. |
| `list_versions` | Your version, the version being served and every published version. |

## Which version it serves

On every call the server reads your project’s lockfile (npm, pnpm or yarn) and then the installed `@inditextech/weave-sdk`, walking up to the repository root. Installing Weave.js after the server started therefore works without a restart.

- With no Weave.js installed, such as in an empty repository, it serves the version of the server itself.
- When the documentation of that version is not published yet, it serves the latest stable version and says so in every response.

## Set it up in your agent

Set it up once, at project level, so the server can read your lockfile and installed types. Pin the version.

- OpenCode
- Claude Code
- Codex
- GitHub Copilot CLI

```bash
opencode mcp add weave-docs -- npx -y @inditextech/weave-mcp@5.13.0
```

The command writes `opencode.json` in the project, and OpenCode starts the server in the project folder. Start a new session so the tools are loaded.

```bash
claude mcp add --scope project weave-docs -- npx -y @inditextech/weave-mcp@5.13.0
```

The command writes `.mcp.json` in the project. Claude Code asks you to approve a project server the first time you start it there. Check it with `claude mcp list`.

Add it to the project’s `.codex/config.toml`, which Codex reads for trusted projects:

```toml
[mcp_servers.weave-docs]
command = "npx"
args = ["-y", "@inditextech/weave-mcp@5.13.0"]
```

To add it for every project instead, run `codex mcp add weave-docs — npx -y @inditextech/weave-mcp@5.13.0`, which writes `~/.codex/config.toml`. Check it with `/mcp` in a Codex session.

Create `.mcp.json` in the project root, the file Claude Code also uses:

```json
{
  "mcpServers": {
    "weave-docs": { "type": "local", "command": "npx", "args": ["-y", "@inditextech/weave-mcp@5.13.0"] }
  }
}
```

Copilot CLI loads project servers after you confirm that you trust the folder. Check it with `copilot mcp list`, which shows `weave-docs` under the workspace servers.

### Other agents

Any other agent that supports MCP servers over stdio can run it. Use the agent’s own documentation to find where project-level MCP servers are configured, and give it:

- a server named `weave-docs`,
- the command `npx`,
- the arguments `-y @inditextech/weave-mcp@<version>`.

### Or ask your AI to do it

Paste this prompt into your agent, with the version filled in:

```text
Add the Weave.js documentation MCP server to this coding agent, for this project only.
It is a local stdio server named "weave-docs", started with:
npx -y @inditextech/weave-mcp@<version>
Use this agent's own documentation to find where project-level MCP configuration goes,
add it there, and tell me if I need to restart the agent or approve the server.
```

## Check that it works

Ask the agent: "List the Weave.js documentation versions with the weave MCP." It should answer with your Weave.js version, the version it serves and the published versions.

## Troubleshooting

| Symptom | What to do |
| --- | --- |
| The tools do not show up | Restart the agent or start a new session. Some agents need you to approve a project server first. |
| Responses say the documentation is "not published yet" | Your version has no published documentation, so the latest stable version is served. Read the [release notes](release-notes/index.md) for what differs. |
| It cannot reach the documentation | It needs to download documentation files from the docs site once per version. Check the connection; later calls use the cache. |
| It serves the wrong version | Run the agent from the project folder, or pass `--project <dir>` or `--weave-version <version>` in the server arguments. |

The cache lives in `~/.cache/weave-mcp`. Set `WEAVE_MCP_CACHE_DIR` to move it. Published versions are cached for good; the version list and the `prerelease` files are refreshed after an hour.

## Requirements

Node.js `18.12.0` or later.
