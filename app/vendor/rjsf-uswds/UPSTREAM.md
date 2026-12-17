# rjsf-uswds upstream provenance

This directory is a source snapshot of the first-party `rjsf-uswds` package: a
U.S. Web Design System theme for React JSON Schema Form that emits USWDS
markup directly.

| Field | Value |
|---|---|
| Repository | `uswds-rjsf` |
| Commit | `70bc348` |
| Source path | `packages/rjsf-uswds/src` |
| Package version | `0.1.0` |
| Declared license | `Apache-2.0` |
| Imported | `2026-12-17` |

The package is not published to the npm registry, so the app compiles this
source itself (import from `@/vendor/rjsf-uswds`). It adds no dependency: its
only requirements are `@rjsf/core`, `@rjsf/utils` and React, which the app
already has, plus the USWDS component styles loaded in `app/styles/uswds.scss`.

One local change, and nothing else differs: the upstream source writes relative imports with a `.js` extension
(`./Theme.js`). The extension is removed here so that Next, Vitest and `tsc`
all resolve the TypeScript files the same way.

To update: copy `packages/rjsf-uswds/src` from the new upstream commit over
this directory, strip the `.js` import extensions again, review the diff,
update the table above, and run lint, typecheck, test and build.
