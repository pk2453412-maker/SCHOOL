# Nginx foundation

`arclivo.conf.example` is an HTTP-only routing template and is not production
ready. Replace the reserved hostname, configure TLS certificate paths and
renewal, validate host routing, and add production rate limits and security
headers before deployment. Never configure a public Nginx location for private
storage.
