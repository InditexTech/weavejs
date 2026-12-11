# Spec Delta

## Purpose
Lets a maintainer publish a local build of the Weave.js packages to a local Verdaccio for testing in other repositories, without any chance of reaching a public registry and without leaving changes in the working tree.

## ADDED Requirements

### Requirement: Publishing targets only the local registry
The system SHALL send every npm call it makes to `http://localhost:4873/`, for the default registry and for the `@inditextech` scope, regardless of the user, global and project npm configuration present on the machine. Before the first publish it SHALL check that both settings resolve to that address from the directory it publishes from, and SHALL abort without publishing when they do not.

#### Scenario: Hostile user configuration
- **WHEN** `~/.npmrc` points `@inditextech` and the default registry at registry.npmjs.org with a valid token
- **THEN** the command publishes to the local registry and makes no request to registry.npmjs.org

#### Scenario: Hostile project configuration
- **WHEN** `code/.npmrc` points at registry.npmjs.org with a valid token
- **THEN** the command publishes to the local registry and makes no request to registry.npmjs.org

#### Scenario: Resolution mismatch
- **WHEN** the registry resolved for any scope differs from `http://localhost:4873/`
- **THEN** the command aborts with an error before publishing anything

### Requirement: The registry is reachable or started
The system SHALL check that the registry answers at `http://localhost:4873/-/ping` before building. When it does not answer, the system SHALL start the registry container if Docker is available and wait until it answers, and otherwise SHALL abort with a message that says how to start it.

#### Scenario: Registry up
- **WHEN** the registry answers the ping
- **THEN** the command continues without starting anything

#### Scenario: Registry stopped, Docker available
- **WHEN** the registry does not answer and Docker is available
- **THEN** the command starts the registry, waits until it answers and continues

#### Scenario: Registry stopped, no Docker
- **WHEN** the registry does not answer and Docker is not available
- **THEN** the command aborts with a message that explains how to start the registry

### Requirement: A dirty tree blocks publishing
The system SHALL refuse to run when any `packages/*/package.json` or `package-lock.json` has uncommitted changes, and SHALL say which files.

#### Scenario: Modified manifest
- **WHEN** a package manifest has uncommitted changes
- **THEN** the command aborts before building or publishing and lists the file

### Requirement: Each run publishes a unique snapshot version
The system SHALL publish every non-private package at the version `<current version>.<epoch seconds>`, with every internal dependency on a Weave.js package rewritten to the same version, under the dist-tag `snapshot`. It SHALL publish in dependency order, and SHALL NOT use a cached result of a previous publish.

#### Scenario: Unique version
- **WHEN** the command runs twice
- **THEN** the two runs publish different versions and neither fails because the version already exists

#### Scenario: Installable set
- **WHEN** the command finishes
- **THEN** every non-private package is installable from the local registry at the printed version, with its internal dependencies resolved at that same version

#### Scenario: Private package
- **WHEN** a package is marked private
- **THEN** it is not published

### Requirement: The working tree is left as found
The system SHALL leave every manifest and the lockfile byte-identical to before the run, whether the run succeeds, fails or is interrupted. It SHALL NOT modify the lockfile, `code/.npmrc` or `~/.npmrc`, and SHALL remove the temporary configuration it created.

#### Scenario: Success
- **WHEN** the command finishes successfully
- **THEN** `git status` shows no change under `code/`

#### Scenario: Failure
- **WHEN** a publish fails midway
- **THEN** the manifests are restored and the command exits with an error

#### Scenario: Interruption
- **WHEN** the command receives SIGINT or SIGTERM
- **THEN** the manifests are restored before it exits

### Requirement: The build can be skipped only when output exists
The system SHALL build the packages before publishing unless told to skip the build. When the build is skipped, it SHALL abort if a package to publish has no build output.

#### Scenario: Skip with output
- **WHEN** the build is skipped and every package has build output
- **THEN** the command publishes without building

#### Scenario: Skip without output
- **WHEN** the build is skipped and a package has no build output
- **THEN** the command aborts and names the package

### Requirement: Publishing is verified and explained
After publishing, the system SHALL confirm that each published package exists in the local registry at exactly the published version, and SHALL print that version, a command block to install it in another repository without changing that repository's npm configuration, and a command block to return that repository to released versions that includes a check that its lockfile no longer mentions the local registry.

#### Scenario: Verified publish
- **WHEN** every package is found at the published version
- **THEN** the command prints the version and both command blocks and exits successfully

#### Scenario: Missing package
- **WHEN** a package cannot be found at the published version
- **THEN** the command exits with an error that names the package

### Requirement: The local registry can be stopped and cleaned
The system SHALL provide commands to start the registry, to stop it, and to remove the snapshot versions it published. Cleaning SHALL act only on the local registry, only on versions of the form `<version>.<epoch>`, and only on Weave.js packages.

#### Scenario: Clean
- **WHEN** the clean command runs
- **THEN** the snapshot versions of the Weave.js packages are removed from the local registry and other packages and versions are untouched

#### Scenario: Stop
- **WHEN** the stop command runs
- **THEN** the registry container stops and stored versions are kept
