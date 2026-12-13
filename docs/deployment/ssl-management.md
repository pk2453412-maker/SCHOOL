# SSL & TLS Management

- TLS 1.2 and TLS 1.3 enabled on Nginx (`infrastructure/nginx/platform.conf`, `tenant-sites.conf`).
- ACME HTTP-01 challenges served exclusively from `/srv/arclivo/acme` via `location ^~ /.well-known/acme-challenge/`.
- Certbot automated renewal timer/cron should reload Nginx (`infrastructure/scripts/reload-nginx.sh`) only after `nginx -t` succeeds.
- Monitor expiration dates proactively (`CERTIFICATE_WARNING_DAYS=30`) in Platform Domain & Readiness consoles.
