The common school ERP portal is not yet a complete business environment.
`/settings/access` exposes school role management, `/settings/access/overrides`
provides temporary two-person permission overrides, and
`/settings/access/reviews` provides school role-assignment reviews. All
tenant-specific operations remain server-authorized and use the shared
tenant-scoped transaction boundary.
