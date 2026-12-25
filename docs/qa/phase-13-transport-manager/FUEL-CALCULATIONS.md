# Fuel and mileage calculations

Fuel logs expose quantity, price, total amount, fuel efficiency and cost per kilometre as stored fields/decimal conversions in dashboard output. The code uses minor units for money where applicable.

| Calculation | Expected | Actual | Difference | Status |
| --- | --- | --- | --- | --- |
| Fuel amount | `quantity × price per unit`, using configured precision | No synthetic DB row was available to compare | Not measured | NOT TESTED |
| Mileage | Distance delta divided by quantity, with valid odometer order | No controlled before/after odometer fixture | Not measured | NOT TESTED |
| Cost per kilometre | Fuel total in minor units divided by distance | No DB fixture | Not measured | NOT TESTED |
| Odometer update | Do not decrease stored odometer during vehicle edit | Service uses `max(existing, input)` | No persistence fixture | PARTIALLY VERIFIED |

Fuel entry, unit conversion, missing odometer, zero distance, refunds and finance posting require isolated fixtures; no real expense/payment was recorded.
