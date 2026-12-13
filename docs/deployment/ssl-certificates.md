# SSL certificates

Wildcard platform certificates require DNS-01 and a supported DNS provider.
Ordinary custom domains use HTTP-01 through a restricted ACME webroot.
Certificates must not be issued or marked active until ownership, DNS, and
routing prerequisites are verified.

Certbot staging mode is recommended for integration testing. Production
certificate requests and renewals require real host access and authorized
credentials. Certificate private keys remain on the restricted host, outside
PostgreSQL and ordinary web application filesystem access.
