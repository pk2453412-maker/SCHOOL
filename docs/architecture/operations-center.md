# Operations center

The operations center depends on measured PostgreSQL, Redis, worker, storage,
domain, certificate, backup, and queue sources. No CPU/RAM/disk or uptime
metric is invented. Alert thresholds, collection intervals, retention, queue
retry authorization, and backup verification remain infrastructure jobs.

## Verified implementation boundary

The operations route reports database connectivity from an actual bounded
transaction. Redis, host CPU/RAM/disk, worker availability, queue depth,
backups, and uptime are returned as unavailable or unknown unless a measured
collector exists. The UI does not present invented health or latency values.
