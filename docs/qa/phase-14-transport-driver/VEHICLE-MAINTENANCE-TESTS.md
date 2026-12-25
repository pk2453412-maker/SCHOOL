# Vehicle maintenance and issue tests

Driver-facing vehicle functions include assigned vehicle view, document visibility, issue/breakdown reporting, incidents, and maintenance/fuel-related reporting where authorized. Maintenance scheduling, clearance, and assignment remain manager functions.

| Scenario                                       | Result                                                        |
| ---------------------------------------------- | ------------------------------------------------------------- |
| Assigned vehicle/details screen                | SOURCE REVIEWED; mobile synthetic suite passes                |
| Driver issue/breakdown operation               | SOURCE REVIEWED; no report submitted                          |
| Maintenance records and clearance              | NOT TESTED — manager-controlled workflow and no isolated data |
| Replacement vehicle update reflected to driver | NOT TESTED — no manager/driver session                        |
| Branch/capacity constraints                    | Existing manager service remains out of driver scope          |

No vehicle status or maintenance record was changed.
