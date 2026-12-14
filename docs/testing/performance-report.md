# Performance Report

**Result: no load or capacity claim.** No staging server, production-like dataset, load runner, or host telemetry was available.

| Measure                                      | Result                                          |
| -------------------------------------------- | ----------------------------------------------- |
| API response percentiles                     | Not measured                                    |
| Concurrent users / throughput                | Not measured                                    |
| PostgreSQL query latency and pool saturation | Not measured                                    |
| Worker throughput / backlog                  | Not measured                                    |
| CPU, RAM, disk, storage I/O                  | Not measured                                    |
| Web Core Web Vitals                          | Not measured                                    |
| Android/iOS startup and memory               | Not measured                                    |
| Recommended production VPS size              | Not derived; requires measured staging workload |

The production Compose file contains per-container memory limits. Those are configuration values, not validated host sizing or verified capacity. Define representative tenant/data volumes and latency/error targets before running load tests.
