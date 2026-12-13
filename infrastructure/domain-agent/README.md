# Domain infrastructure agent

The domain agent has not been deployed. It must be a host-level, least-privilege
service that accepts only allowlisted operations:

- prepare ACME challenge files;
- request an approved certificate;
- generate a staged virtual-host file;
- validate Nginx;
- atomically install and reload Nginx;
- disable a previously activated domain;
- reconcile and inspect certificate metadata.

The ordinary Next.js application must not execute host commands or hold DNS
provider credentials. The agent must validate normalized hostnames, fixed
upstream names, operation identifiers, and replay tokens; it must never accept
arbitrary command strings or filesystem paths.
