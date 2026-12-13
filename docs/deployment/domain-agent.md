# Domain agent

The domain agent source is limited to an allowlisted operation policy. It does
not execute arbitrary commands. Deployment must use least-privilege host
credentials and authenticated internal communication.

Approved operations are challenge preparation, certificate request, staged
virtual-host generation, Nginx validation/install/reload, domain disable,
certificate inspection, and reconciliation. DNS provider credentials and ACME
account keys must remain outside the Next.js process.
