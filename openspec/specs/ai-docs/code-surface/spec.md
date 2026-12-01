# ai-docs/code-surface Specification

## Purpose
Defines the minimum in-code documentation the published SDK type declarations must carry for the core extension points, so agents and IDEs that read the declarations in `node_modules` see intent without opening the docs site.

## Requirements

### Requirement: Core extension points are documented in declarations
The public members of the main `Weave` class and of the node, action and plugin base classes SHALL carry doc comments describing purpose, parameters and return value, and those comments SHALL be present in the published type declarations.

#### Scenario: Declarations keep comments
- **WHEN** the SDK is built and its type declarations inspected
- **THEN** documented public members of `Weave`, the node base class, the action base class and the plugin base class show their doc comments

#### Scenario: Coverage threshold
- **WHEN** a documentation-coverage check runs over those four classes
- **THEN** every public member is documented, or the check lists the undocumented ones and fails

### Requirement: Comments link to the documentation
Doc comments on those classes SHALL reference the corresponding documentation page where one exists.

#### Scenario: Link present
- **WHEN** a documented class or member has a dedicated docs page
- **THEN** its doc comment contains a link to the latest stable page

### Requirement: No behavior change
Adding or editing doc comments SHALL NOT alter runtime behavior or the public type surface.

#### Scenario: Type surface identical
- **WHEN** declarations are compared before and after the change ignoring comments
- **THEN** they are identical
