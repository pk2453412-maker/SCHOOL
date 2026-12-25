# Parent multiple-child tests

## Automated evidence

- Android fixture contains two authorized children with different class/section data and different fee capability. The dashboard request asserts the selected student ID is sent to the server.
- The cache regression confirms old-child dashboard and fee records are removed while the other child's cached record remains.
- A new regression starts a child B dashboard request, switches from child A to B, and verifies B's in-flight query remains active.
- The web fee test selects child B and confirms both the ledger request and the shared Parent context now identify child B.
- When the active child lacks fee permission, the finance page does not silently select a sibling ledger; it asks the parent to choose an authorized child.
- A delayed child A ledger response cannot replace child B's receipt after switching.
- A saved web child selection is accepted only when that child appears in the verified context; the finance regression confirms the current authorized child ledger is selected.

The mobile Parent workflow file passed 8/8 tests. ParentFinanceCenter passed 4/4 tests. These are component/query contract checks, not an authenticated multi-child database workflow.

## Not tested

- Three or more children, cross-branch enrollment, guardians spanning multiple schools, account relink/revocation and refresh/logout/login persistence against PostgreSQL.
- Slow-network child switching through an authenticated browser/device and server responses arriving out of order.
- Attendance, homework, exam, payment, document, transport and notification records for a larger synthetic family dataset.

Database-backed cases are blocked by the unavailable local Docker engine. Browser and Android runtime cases are also blocked; no child data was mixed or claimed verified from source alone.
