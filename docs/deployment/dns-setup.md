# DNS setup

Production DNS records are not configured by this repository.

- Create an A record for the platform marketing/base hostname.
- Create `*.tenant-base` A records for wildcard school subdomains.
- Configure explicit admin, portal, and API A records where needed.
- Custom apex domains require an approved A/AAAA/ALIAS/ANAME setup according
  to the customer's DNS provider.
- WWW domains require a CNAME or reviewed provider-specific apex setup.
- Preserve MX, SPF, DKIM, DMARC, and unrelated records.

TXT ownership records use `_arclivo-verify.<hostname>`.
