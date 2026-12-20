# Starting state and previous phases

**Phase 1:** The dedicated web portal and navigation exist. The web routes and existing screenshots provide starting evidence. Source and responsive browser retests are reported separately.

**Phase 2:** Catalog, inventory, barcode labels, lending, reservations, quote-only fines, acquisitions, stock verification and reports use the ERP library schema. No dedicated digital library repository or posted finance ledger existed.

**Phase 3:** The original worktree already contained the Librarian role mapping, tabs and partial screens. The follow-up implemented the scanner, issue/return/renewal, member lookup, stock review and the missing operational routes. The full mobile regression suite ran after those changes.

The repository had existing uncommitted portal and local build work. QA used the isolated Compose database and separate web build output. Existing local and production database connections were outside the test workflow.
