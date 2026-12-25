# Route management tests

Website `/portal/transport/routes`, Android `routes`, route APIs and route-stop APIs were discovered. Route records are branch-scoped in the dashboard. No map provider-backed route was created or changed.

| Case | Expected | Actual / status |
| --- | --- | --- |
| Route listing in branch dashboard | Return only routes in authorized branch scope | PASS — query review and service tests |
| Route create/edit/activation and unique code | Validate scope and persist authorized changes | NOT TESTED end to end |
| Vehicle/driver assignment and trip timetable | Avoid conflicts and preserve role permissions | NOT TESTED with synthetic DB records |
| Route export/history | Keep branch/session data consistent | NOT TESTED |

Road distance, duration and ETA cannot be verified without configured routing provider and synthetic coordinates.
