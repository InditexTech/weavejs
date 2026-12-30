# Design

## Decisions

**The grid replaces the images tool's own loop,** on by default with no setting. Positions are computed before the images are added.

**Export the functions as they are,** with `Weave` prefixed types. Tidy up and pack were dropped, so nothing else is added.

**Shortcuts are documented, not registered:** the app owns the keyboard.
