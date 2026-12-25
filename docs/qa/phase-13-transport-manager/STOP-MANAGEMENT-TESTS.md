# Stop management tests

Website route sections, Android `stops`, and stop/route-stop API handlers were found. Route stop order is represented by persisted `stopOrder`; route stop lookup is restricted to stops referenced by visible routes in the dashboard.

| Case | Expected | Actual / status |
| --- | --- | --- |
| List route stops for visible routes | No unrelated branch stop assignment appears | Source query constrained by visible route IDs |
| Create/edit/delete and reorder stop | Keep valid route scope and sequence | NOT TESTED end to end |
| Map coordinates and route line | Display truthful coordinates and geometry | NOT TESTED with map provider |
| Pickup/drop direction and time | Match the configured trip direction | NOT TESTED |

No real school or student coordinates were used.
