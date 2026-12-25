# Parent homework and assignment tests

## Coverage discovered

Parent web homework and learning pages, Android homework list/detail and academic overview screens, and verified guardian homework/results services are present. The mobile dashboard reads assignments for the selected linked child and displays teacher feedback where published.

## Verification status

- Android Parent dashboard workflow fixture verifies server-provided homework title and teacher feedback render.
- Parent mobile workflow suite passed 8/8 tests; ParentLearningPanel tests were included in the focused web run and passed.
- Dashboard assignment fetch failures are now represented by `unavailableSections` and an accessible partial-data warning.
- Parent is limited to monitoring published student assignment/submission state; no parent-side student submission was introduced.
- Attachment download, submission/evaluation synchronization, overdue rules, marks and large-history behavior were not tested against PostgreSQL/storage or a real device.

Teacher create → student submit → teacher evaluate → parent receives updated information remains blocked as a cross-portal database workflow.
