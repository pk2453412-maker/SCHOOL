# Live map tests

| Feature                                | Result                                                                                                         |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Driver route map source and stop order | SOURCE REVIEWED — native route uses shared transport map component and ordered route stops                     |
| Current location on driver UI          | PARTIALLY VERIFIED — uses latest server telemetry when present; no live feed run                               |
| Parent live location source            | PARTIALLY VERIFIED — expires stale events and filters to the assigned route/direction and active departed trip |
| Delayed active trip map availability   | SOURCE REVIEWED — active query now includes departed `DELAYED` trips                                           |
| Map provider availability/API key      | NOT TESTED — no live app/runtime configuration supplied                                                        |
| Marker accuracy and route line         | NOT TESTED on device/browser                                                                                   |
| Road navigation claim                  | NOT VERIFIED — external directions are available; straight-line calculations are not road routing              |

No location screenshot or real coordinate was saved.
