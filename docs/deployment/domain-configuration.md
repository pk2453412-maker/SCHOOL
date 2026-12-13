# Domain & SSL Configuration Guide

## Platform Hostnames (Configurable per Environment)
- Marketing: `school.arclivolabs.com`
- Portal: `portal.school.arclivolabs.com`
- Admin: `admin.school.arclivolabs.com`
- API: `api.school.arclivolabs.com`
- Tenant subdomains: `*.school.arclivolabs.com`

## Verified Custom Domains (`infrastructure/domain-agent/`)
- School custom domains require DNS ownership TXT/CNAME verification before provisioning vhosts (`infrastructure/nginx/templates/custom-domain.conf.template`) or requesting ACME TLS certificates (`infrastructure/nginx/templates/acme.conf.template`).
- `CERTIFICATE_WARNING_DAYS` defaults to 30 days. Let's Encrypt wildcard certificates (`*.school.arclivolabs.com`) require DNS-01 ACME challenge automation. Never request certificates for unverified third-party domains.
