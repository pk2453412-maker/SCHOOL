# Examination creation tests

**Status: PARTIALLY VERIFIED**

- Automated synthetic service coverage creates examination types, a grading scale and an examination with configured classes and subjects.
- Schedule save now rejects classes/sections outside the examination branch/session and rejects subject/class mappings not configured on the examination.
- Existing package schemas validate creation fields before database writes.
- Authenticated create/edit/draft persistence, refresh durability, branch/session dropdown values and status transitions were not exercised against PostgreSQL/browser runtime.
