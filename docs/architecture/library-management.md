# Library Management

The library domain separates bibliographic data from copies. Libraries contain categories, authors, catalog titles, editions, physical copies, members, and circulation policies. A copy carries its accession/barcode identity; it is not a duplicate title. Existing student and employee records provide member identities.

The `/portal/library` workflows and `/api/v1/school/library` routes support catalog and copy maintenance, member registration, policy configuration, issue, return, renewal, reservation queue handling, and overdue quotes. Copy and edition locks prevent duplicate active loans and competing reservation claims. Branch scope and library permissions are checked in server services.

Overdue fine quotes use minor currency units and remain informational. There is no receivable, payment, or general-ledger posting. Digital lending, fine approval, circulation stocktake, notice expiry/reminders, and generated barcode image labels remain incomplete. See [library circulation](library-circulation.md) for transaction details.
