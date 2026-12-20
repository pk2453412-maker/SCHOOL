# Website and ERP synchronization

Mobile and the Librarian website use the same tenant-scoped library tables, inventory and circulation APIs. Invalidation refreshes the mobile desk after writes and when the app resumes. Cache keys include school, branch and workspace epoch.

Student campus and linked-parent library views read a student's authorized memberships across libraries. Student reservations use the membership in the selected library. Test evidence and any verification gaps are recorded in the connected ERP report.
