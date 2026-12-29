<!--
SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)

SPDX-License-Identifier: Apache-2.0
-->

# Contributing Guide

Thank you for your interest in contributing to this project! We value and appreciate any contributions you can make.

To maintain a collaborative and respectful environment, please consider the following guidelines when contributing to this project.

## Prerequisites

- Before starting to contribute to the code, you must first sign the
  [Contributor License Agreement (CLA)](https://github.com/InditexTech/foss/blob/main/CLA.md). Detailed instructions on how to proceed can be found [here](https://github.com/InditexTech/foss/blob/main/CONTRIBUTING.md).

## How to Contribute

1. Open an issue to discuss and gather feedback on the feature or fix you wish to address.
2. Fork the repository and clone it to your local machine.
3. Create a new branch to work on your contribution: `git checkout -b your-branch-name`.
4. Make the necessary changes in your local branch.
5. Ensure that your code follows the established project style and formatting guidelines.
6. Perform testing to ensure your changes do not introduce errors.
7. Make clear and descriptive commits that explain your changes.
8. Push your branch to the remote repository: `git push origin your-branch-name`.
9. Open a pull request describing your changes and linking the corresponding issue.
10. Await comments and discussions on your pull request. Make any necessary modifications based on the received feedback.
11. Once your pull request is approved, your contribution will be merged into the main branch.

## Contribution Guidelines

- All contributors are expected to follow the project's [code of conduct](CODE_OF_CONDUCT.md). Please be respectful and considerate towards other contributors.
- Before starting work on a new feature or fix, check existing [issues](../../issues) and [pull requests](../../pulls) to avoid duplications and unnecessary discussions.
- If you wish to work on an existing issue, comment on the issue to inform other contributors that you are working on it. This will help coordinate efforts and prevent conflicts.
- It is always advisable to discuss and gather feedback from the community before making significant changes to the project's structure or architecture.
- Ensure a clean and organized commit history. Divide your changes into logical and descriptive commits.
- Document any new changes or features you add. This will help other contributors and project users understand your work and its purpose.
- Be sure to link the corresponding issue in your pull request to maintain proper tracking of contributions.

## Development

This project is a monorepo using [Nx](https://nx.dev/) and [NPM](https://docs.npmjs.com/about-npm). We also make heavy use of NPM [Workspaces](https://docs.npmjs.com/cli/v7/using-npm/workspaces). All code is located on the `/code` folder.

Weave.js is separated in several packages for better maintainability, these packages are located on the `code/packages` folder:

- `react`: Package that contains the helper to use Weave.js with React.
- `weave-mcp`: Package that contains the local MCP server that gives AI coding agents the documentation and type signatures of the Weave.js version a project uses.
- `sdk`: Main package of Weave.js, contains the SDK.
- `store-azure-web-pubsub`: Package that contains the client / server side of a Store that uses Azure Web PubSub as transport.
- `store-websockets`: Package that contains the client / server side of a Store that uses Websockets as transport.
- `types`: Package that contain all the TS typings for the project.

### Installation

Before start we need to install all the dependencies to work with the monorepo, this is done by executing the following command from the `/code` folder.

```
npm install
```

### Frontend & Backend Setup

Is good practice to setup a backend and frontend application on your local development environment that you can use to develop & test the changes made to the different packages that your PR touches. The [weavejs-frontend](https://github.com/InditexTech/weavejs-frontend) and [weavejs-backend](https://github.com/InditexTech/weavejs-backend) showcase repositories are working examples you can use for this, and the [quickstart][docs-quick-start-url] in our documentation shows how to start from scratch.

### Development Tasks

Once you have a backend and frontend to test locally the changes on the different packages, you can perform several operations on top of the different packages:

- `build`: build the package.
- `lint`: lints the package.
- `format`: formats the package using prettier.
- `link`: links the package.
- `test`: test the package (\*).

(\*): as today not all packages contain unitary tests

All this operations can be performed:

- Per package, just launch the following command:

  ```
  npm run <operation> --workspace=<package-name>
  ```

  Where `<package-name>` is the name of the package you want to build. You can find the package name in the `package.json` file, attribute `name` of each `/code/packages/*` folder.

- All packages:

  ```
  npm run <operation>
  ```

All commands are launched from the `/code` folder.

### Development Flow

For start:

1. Setup your test backend & frontend.
2. Install the monorepo dependencies.
3. Build all the packages.
4. Link all the packages.
5. On the backend / frontend project run:

   ```
   npm link @inditextech/<package-name> @inditextech/<package-name-2> ...
   ```

   To link the built packages and use this instead of installed from NPM.

6. Start your backend, this will use the built linked packages.
7. Before starting the frontend, setup the following environment variables:
   1. `WEAVE_KONVA_PATH`, that points to the konva instance of your node_modules folder: `<project_path>/code/node_modules/konva`.
   2. `WEAVE_YJS_PATH`, that points to the yjs instance of your node_modules folder: `<project_path>/code/node_modules/yjs`.
8. Start your frontend, this will use the built linked packages and will also use a single instance of `konva` and `yjs` packages.

To make a change and test it:

1. Make a change on a package or packages related to the Feature of Fix you're trying to solve.
2. Build the package or packages.
3. Refresh your frontend or backend - depending on the change performed, and test the change.

As you can see to test you can repeat steps 1-3 as many times as you want.

### Testing a build in another repository (Verdaccio)

`npm link` is not always enough, for example to test the packages installed the way a consumer installs them. For that, publish the packages to a [Verdaccio](https://verdaccio.org/) registry that runs on your machine. You need Docker, and all commands are launched from the `/code` folder.

- `npm run local:up`: starts the registry from `code/docker-compose.yml` at `http://localhost:4873/`.
- `npm run publish:local`: builds and publishes every package to the local registry, then prints the version and the commands to use it. Add `-- --skip-build` to reuse the current build. It starts the registry for you if it is down.
- `npm run local:clean`: removes the snapshot versions published this way from the local registry.
- `npm run local:down`: stops the registry (published versions are kept).

`publish:local` can only ever talk to `http://localhost:4873/`. It ignores your `~/.npmrc`, the global npm config and `code/.npmrc`, so your npm tokens are never used. It refuses to run if a `package.json` of a package or `package-lock.json` has uncommitted changes, publishes every package as `<version>.<epoch>` (for example `5.14.0-SNAPSHOT.1765432100`) with the dist-tag `snapshot`, and leaves your manifests and the lockfile exactly as they were, also when it fails.

> [!WARNING]
> To test a local build, never run `npm run publish:snapshot` or `npm publish` directly. They use your npm configuration and can publish to the public npm registry. `publish:snapshot` is meant for the CI.

To use a published build in the backend or frontend, install the exact version that `publish:local` printed, passing the scope registry on the command line instead of editing any `.npmrc`:

```
npm install @inditextech/weave-sdk@<printed version> @inditextech/weave-types@<printed version> ... \
  --@inditextech:registry=http://localhost:4873/
```

The packages depend on each other at an exact version, so install every `@inditextech/weave-*` package that project uses at the same version. A range such as `^5.14.0-SNAPSHOT` does not match the snapshot.

To go back to the released versions, install them again without the flag and check that nothing points to the local registry. Never commit a lockfile that does:

```
npm install @inditextech/weave-sdk@<released version> @inditextech/weave-types@<released version> ...
grep -c localhost package-lock.json   # must print 0
```

### Adding a new package

npm trusted publishing cannot create a package, so a package added under `code/packages/` needs some manual setup on npm before its first release. Until it is done, the release and snapshot workflows stop at the "Verify packages exist in registry" step, before anything is published, committed or tagged.

1. Publish a snapshot of the package by hand, under a tag other than `latest`: `npm publish --tag next --access public`.
2. On npmjs.com, open the package **Settings** and add a **Trusted Publisher**: GitHub Actions, organization `InditexTech`, repository `weavejs`, workflow `code-npm_node-publish-release-and-snapshot.yml`, and tick the `npm publish` allowed action.
3. Do step 2 shortly before the release. A trusted publisher that has not been validated by a first successful publish expires after 2 days; if it does, delete it and add it again.
4. Re-run the stopped workflow. The first publish through the workflow validates the trusted publisher.

### Before Submitting

- Lint your code with `npm run lint`.
- Format your code with `npm run format`.
- Link the PR to the issue it solves: add `Closes #ISSUE_ID` to the PR description (the PR template has the line), or link the issue from the Development sidebar. A plain `#ISSUE_ID` mention does not count. GitHub only reads closing keywords on PRs to the default branch, so for a `main-*` branch use the Development sidebar.
  - Do not edit `code/CHANGELOG.md`: the release job generates one entry per linked issue, `- [#ISSUE_ID](https://github.com/InditexTech/weavejs/issues/ISSUE_ID) ISSUE_TITLE`, with the **verbatim title of the issue** at release time.
  - The section comes from the issue labels, first match wins: `security` → Security, `bug` → Fixed, `enhancement` or `kind/feature` → Added, anything else → Changed (flagged as guessed).
  - An issue with both `bug` and `enhancement` goes to Fixed, because `bug` comes first in the order.
  - Issues labelled `internal` or `kind/internal` (for example tracking issues like "Release docs X") get no entry, and an issue already listed in an earlier release is not listed again. Both are shown in the report.
  - To change the wording of an entry, edit the issue title; to change its section, change the issue labels.
  - Releases up to 5.7.1 keep their hand-written changelog sections as history. From the next release on, the generated output is the source of truth.
  - The `Changelog / Linked issue` check reports the entries the PR will generate, and fails if the PR has no linked issue. Dependabot PRs are exempt. A change with no changelog entry (chores, CI) links an issue labelled `internal`.

- Releases are explicit. Merging a PR publishes nothing unless it has one of the following labels. The release then includes everything merged since the previous one. Only maintainers can add labels, and they must add them before the merge. An administrator can also release by hand, running the publish workflow with the `release` action.

  - `release-type/major`: when this PR is merged a major release will be performed.
  - `release-type/minor`: when this PR is merged a minor release will be performed.
  - `release-type/patch`: when this PR is merged a patch release will be performed.
  - `release-type/hotfix`: when this PR is merged a hotfix release will be performed.

- Document your changes, check the Documentations section of this document.

## Documentation

This project documentation is built with [Antora](https://antora.org/) via [docouture](https://github.com/InditexTech/docouture) and [NPM](https://docs.npmjs.com/about-npm). All code is located on the `/docs` folder.

Documentation is based on AsciiDoc and the content files are located on `/docs/src/modules/<module>/pages`, one page per file. Every page must have a corresponding `xref:` entry in that module's `nav.adoc`, or it builds but stays unreachable from the navigation.

### Installation

Before start making changes to the documentation we need to install all the dependencies to work with it, this is done by executing the following command from the `/docs` folder.

```
npm install
```

### Documentation Tasks

Once you have a backend and frontend to test locally the changes on the different packages, you can perform several operations on top of the different packages:

- `dev`: build the site and serve it locally with live reload, rebuilding on every change.
- `build`: builds the documentation site once.
- `clean`: removes the local build output.
- `check-links`: checks the built site for broken links.
- `git:pre-push`: builds the site and runs `check-links`, used as this repo's pre-push hook.

All this operations can be performed launching the following command on the `/docs` folder:

```
npm run <operation>
```

### Documentation Flow

For start:

1. Install the documentation dependencies.
2. Start the documentation site locally (`npm run dev`).

To make a change and test it:

1. Make a change on an AsciiDoc file and save it.
2. Check the changes on the live local site.

As you can see to test you can repeat steps 1-2 as many times as you want.

### Documentation Release Checklist

Complete this checklist for **every release of any kind** (major, minor, patch or hotfix), not only for majors, and not for every individual change. Every released version gets its own release notes page. You may still update it incrementally as changes are made to keep track of what is pending for the next release.

1. Identify the upcoming version: the one after the latest released version, matching the `release-type/*` label of the PR.
2. Check the entries the release will add to `code/CHANGELOG.md`: they are generated from the issues closed by the PRs merged since the last release (see the release preview comment, or run `node .github/scripts/changelog-from-prs.mjs --dry-run` with a `GITHUB_TOKEN`). Fix wording or sections in the issues, not in the file.
3. If the release includes public API changes, document them in the relevant API reference file under `docs`.
4. Create or update the release notes page at `docs/src/modules/main/pages/release-notes/<version>.adoc`, whatever the release type. A quick way to start is `node .github/scripts/release-notes-seed.mjs <version> --write`, which drafts the page from the `code/CHANGELOG.md` section of that version:
   - If the page is new, add its title, description, release date, and change sections.
   - If the page already exists, add the release changes under the corresponding sections.
5. Keep the pattern: the current major lists every version; an older major keeps only its `.0.0` page, its minors with user-facing changes and its last patch (when a new major ships, drop the previous major's other patch pages from the nav and the index). Add the new page to the release notes tree in `docs/src/modules/main/nav.adoc` under its major (`vN.x`), and to its `== N.x` section in `docs/src/modules/main/pages/release-notes/index.adoc`, keeping versions newest first.
6. Add an entry for the release at the top of `docs/src/modules/main/pages/changelog/index.adoc`.

### Before Submitting

- Set the version to release of the docs on the `docs/.release-version` file.

## Helpful Resources

- [Project documentation](README.md): Refer to our documentation for more information on the project structure and how to contribute.
- [Issues](../../issues): Check open issues and look for opportunities to contribute. Make sure to open an issue before starting work on a new feature or fix.

Thank you for your time and contribution! Your work helps to grow and improve this project. If you have any questions, feel free to reach out to us.

[docs-quick-start-url]: https://inditextech.github.io/weavejs/latest/main/quickstart/
