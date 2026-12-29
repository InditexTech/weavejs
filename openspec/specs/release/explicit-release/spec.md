# release/explicit-release Specification

## Purpose
Defines when merging a pull request publishes a release of the packages, so that releasing is always a deliberate act by a maintainer.

## Requirements

### Requirement: A merge releases only when asked to
Merging a pull request SHALL publish a release only when the pull request has a `release-type/*` label at the moment it is merged and it changes release-relevant files. This MUST hold under every development flow of the repository.

#### Scenario: Merge without a release label
- **WHEN** a pull request that changes package code is merged without a `release-type/*` label
- **THEN** no version is bumped, tagged or published

#### Scenario: Merge with a release label
- **WHEN** a pull request that changes package code is merged with `release-type/minor`
- **THEN** a minor release is published

#### Scenario: Label added after the merge
- **WHEN** a `release-type/*` label is added to an already merged pull request
- **THEN** no release is published

#### Scenario: Pull request closed without merging
- **WHEN** a pull request with a `release-type/*` label is closed without being merged
- **THEN** no release is published

### Requirement: Pending changes go into the next release
A release SHALL include the changelog entries of every pull request merged since the previous release, including those merged without a release label.

#### Scenario: Release after several unreleased merges
- **WHEN** two pull requests are merged without a release label and a third is then merged with `release-type/patch`
- **THEN** the released changelog has the entries of the issues closed by all three

### Requirement: A release can be started by hand
An administrator SHALL be able to publish a release of the pending changes without merging a pull request, choosing the release type.

#### Scenario: Manual release
- **WHEN** an administrator runs the publish workflow with the release action and a release type
- **THEN** a release of that type is published with the pending changes

### Requirement: Every pull request links an issue
The linked-issue check SHALL fail for a pull request with no linked issue, and no label SHALL waive it. Pull requests opened by Dependabot are exempt.

#### Scenario: Unlinked pull request
- **WHEN** a pull request has no linked issue
- **THEN** the check fails, whatever labels the pull request has

#### Scenario: Work with no changelog entry
- **WHEN** a pull request links an issue labelled `internal` or `kind/internal`
- **THEN** the check passes and the issue adds no changelog entry

#### Scenario: Dependabot
- **WHEN** Dependabot opens a pull request with no linked issue
- **THEN** the check passes

### Requirement: The pull request says what merging does
The changelog report of a pull request with changelog entries SHALL state whether merging publishes a release or leaves the entries for the next one.

#### Scenario: Report without a release label
- **WHEN** the pull request has no `release-type/*` label
- **THEN** the report says merging publishes no release and the entries go into the next one

#### Scenario: Report with a release label
- **WHEN** the pull request has a `release-type/*` label
- **THEN** the report lists the entries the release will add to the changelog
