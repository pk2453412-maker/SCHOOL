# Website configuration foundation

The package provides Zod schemas for a small allowlist of website section
identifiers, page JSON, navigation targets, and theme tokens. Page content is
data, not executable JavaScript or HTML. A future renderer must map the
allowlisted component identifiers to trusted components and render text as text;
it must not use `dangerouslySetInnerHTML`.

The editor, public website rendering, verified hostname resolution, and a
100-component library are not implemented in this phase.
