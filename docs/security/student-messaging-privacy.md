# Student & Guardian Messaging Privacy Policy

- **Multi-Child Data Separation**: Private financial or academic communications (`FEE_FINANCE`, `EXAM_RESULT`, `ATTENDANCE`) set `requiresStudentContextSplit = true` so Child A and Child B balances are never merged or exposed across separate student records, while general announcements deduplicate per contact.
- **Custody & Relationship Enforcement**: Guardian dispatch verifies `StudentGuardianRelationship.status = 'ACTIVE'` and `canReceiveNotifications = true`, skipping revoked or restricted contacts.
- **Unresolved Contact Guard & Safe Reports**: Unresolved/ambiguous inbox threads mask `linkedStudentId`, and CSV report exports sanitize spreadsheet formulas (`escapeCsvFormulaCell`).
