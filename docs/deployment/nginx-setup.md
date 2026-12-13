# Nginx setup

Templates under `infrastructure/nginx/templates` are source templates, not
automatically applied. A host agent must stage a generated virtual host,
run `nginx -t`, atomically install it, reload only after successful validation,
and restore the previous working configuration on failure.

Port 80 must serve ACME challenges and HTTP-to-HTTPS redirects. Port 443 must
only serve configured TLS hostnames. PostgreSQL, Redis, worker processes, and
the infrastructure agent must not be public listener targets.
