# Production VPS Infrastructure & Deployment Guide

## Production Topology
- **Operating System:** Ubuntu 24.04 LTS (Hardenized VPS)
- **Containerization:** Docker & Docker Compose (`docker-compose.production.yml`)
- **Reverse Proxy:** Nginx with Let's Encrypt TLS (Strict HTTP/2 & SSL Labs Grade A+)
- **Database:** PostgreSQL 16 with Row Level Security (RLS) & Connection Pooling (PgBouncer)
- **Background Worker:** Node.js Worker (`@arclivo/worker`) handling build tasks, document generation, and notifications
- **File Storage:** Local VPS Storage (`storage/app-artifacts/`, `storage/documents/`) backed by encrypted volume snapshots
