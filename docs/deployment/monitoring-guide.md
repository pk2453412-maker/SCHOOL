# Monitoring Guide

The repository includes health/ready routes, a permission-gated platform readiness view, Prometheus rule files, and host scripts. They are implementation artifacts; no deployed monitoring backend, alert receiver, or operational on-call path was verified.

## Signals to configure on staging

- `/api/health` and `/api/ready` with independent external probes.
- PostgreSQL and Redis availability, connection saturation, storage capacity, and migration state.
- BullMQ worker liveness, stalled/failing jobs, and queue age without exposing job payloads.
- Backup freshness **and** a recent successful isolated restore verification.
- Nginx TLS expiry, 4xx/5xx rates, latency percentiles, and host CPU/RAM/disk.
- Privacy/security events through an approved access-controlled log sink with retention limits.

The readiness view now reports a backup as `PASS` only when its manifest says an isolated restore was verified, both encrypted archives exist and are non-empty, and the manifest timestamp is within 24 hours. Its check does not independently recompute archive hashes on every page request; the verification script performs checksum and restore checks. Alert thresholds and recipients must be reviewed for the target VPS before deployment.

Related source files: `infrastructure/monitoring/prometheus-rules.yml`, `infrastructure/monitoring/alert-thresholds.example.env`, and [existing monitoring notes](monitoring.md).
