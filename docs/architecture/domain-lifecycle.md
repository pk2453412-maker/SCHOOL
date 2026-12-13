# Domain lifecycle

The implemented operations are:

- reserve a custom domain;
- regenerate an ownership challenge;
- verify TXT ownership;
- verify public IPv4 DNS;
- set a primary domain;
- school/platform disable or disconnect;
- platform activate after ownership and DNS prerequisites.

Generic status updates are not exposed. Disconnect and disable operations
invalidate routing/cache state and preserve append-only lifecycle and audit
events. Certificate and infrastructure reconciliation remain intentionally
separate and require the host-side agent.
