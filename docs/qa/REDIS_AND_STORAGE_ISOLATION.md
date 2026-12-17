# Redis and storage isolation

The QA Compose project has a dedicated Redis container, volume, loopback port 56380, password, and Redis database 15. QA runs append their run ID to QA_REDIS_PREFIX so queue names can be separated per run. The web server receives the QA Redis URL only.

The QA storage root is storage/qa/ with uploads, generated-documents, website-assets, temporary, and artifacts subdirectories. The setup check resolves the path and refuses symlink escapes. The app smoke server receives this root as STORAGE_ROOT.

The setup command verifies Redis authentication, selects database 15, and requires PONG. No worker process is started by QA Phase 1. Production queues and external jobs are not consumed.

Current machine status: Docker is unavailable, so Redis readiness and storage creation have not been executed. The path guard has unit coverage.
