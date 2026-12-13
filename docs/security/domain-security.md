# Domain security

Hostname validation rejects protocols, paths, ports, IP addresses, wildcards,
malformed IDNA names, and reserved platform labels. TXT challenges use
cryptographically random tokens and store only SHA-256 hashes. Challenge
tokens are returned once for setup and old challenges are revoked on
regeneration.

DNS and connectivity checks use bounded public resolvers and reject loopback,
private, link-local, and cloud-metadata address ranges. CNAME chains are
depth-bounded. Arbitrary URL fetching is not supported.

Platform and school mutations require server-side authorization and tenant
transactions. Cache entries cannot activate a mapping that PostgreSQL no longer
marks active, verified, and routable.
