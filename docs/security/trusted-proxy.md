# Trusted proxy boundary

Nginx must overwrite forwarding headers and only proxy from an internal
network or container network. The application origin must not be directly
published. Platform domains, wildcard school subdomains, and verified custom
domains converge on the one Next.js container.

`X-Forwarded-Host` is derived from the validated effective Host header, not
accepted as an external override. Direct origin access must be blocked by
network policy. Unknown hosts are denied before application routing.
