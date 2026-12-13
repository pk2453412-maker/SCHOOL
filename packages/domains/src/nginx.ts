import { normalizeHostname } from "./hostname";

export interface NginxDomainConfig {
  hostname: string;
  upstream: string;
  acmeChallengeEnabled: boolean;
  redirectToHttps: boolean;
  redirectToPrimaryHostname?: string;
}

export function generateSafeNginxDomainConfig(input: NginxDomainConfig): string {
  const hostname = normalizeHostname(input.hostname);
  if (!/^[a-z][a-z0-9_-]*(:[0-9]{1,5})?$/.test(input.upstream)) {
    throw new TypeError("Nginx upstream must be a fixed service name or host:port");
  }
  if (input.redirectToPrimaryHostname) {
    normalizeHostname(input.redirectToPrimaryHostname);
  }
  const acmeLocation = input.acmeChallengeEnabled
    ? `
    location ^~ /.well-known/acme-challenge/ {
        root /srv/arclivo/acme;
        default_type text/plain;
        try_files $uri =404;
    }
`
    : "";
  if (input.redirectToHttps) {
    return `server {
    listen 80;
    listen [::]:80;
    server_name ${hostname};
${acmeLocation}
    location / {
        return 301 https://$host$request_uri;
    }
}`;
  }
  const redirect = input.redirectToPrimaryHostname
    ? `    location / { return 301 https://${input.redirectToPrimaryHostname}$request_uri; }`
    : `    location / {
        proxy_pass http://${input.upstream};
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }`;
  return `server {
    listen 443 ssl;
    listen [::]:443 ssl;
    server_name ${hostname};
${redirect}
}`;
}
