# Transport Management

The transport schema contains vehicles and their private document metadata, routes, ordered stops, route-stop assignments, student transport allocations, trips, and trip passenger events. Student and employee identities are reused. Route capacity is checked against active allocations inside server transactions; trip boarding and drop-off are separate recorded events.

The school portal and `/api/v1/school/transport` APIs support vehicle/route setup, student allocations, trip creation and status, and passenger events. Transport pages are branch-scoped and permission-checked. Student stop and trip details are restricted to users with the relevant transport permission or active linked guardian access.

Vehicle documents can be recorded against an existing school vehicle, optionally linked to an active private `FileAsset`, with issue/expiry metadata and a separate staff review status. The expiring-document list is branch-filtered. A verified record means the school user reviewed the record; it does not establish jurisdictional compliance. Driver identity is reused from active employees on trip assignments.

The current operational slice still does not expose a complete driver authorization/licence workflow, fuel logs, vehicle maintenance and expense posting, transport billing, or a GPS device adapter. It must not be described as live tracking. Optional GPS adapter design and privacy boundary are documented in [GPS tracking adapters](gps-tracking-adapters.md).
