# Pre-trip inspection tests

| Check                                                         | Result                                                                               |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Vehicle, documents, equipment, fuel/cleanliness items present | SOURCE REVIEWED                                                                      |
| Unchecked item initial state                                  | PASS — native UI defaults all four items to `PENDING`; UI regression assertion added |
| Failed or pending item cannot be treated as cleared           | PASS — `isInspectionPassed` accepts only all-`PASS`; server approval gate remains    |
| Odometer cannot go below vehicle value                        | SOURCE REVIEWED — service validates start reading                                    |
| Optional photo and notes                                      | SOURCE REVIEWED — existing upload and note path                                      |
| Manager clearance before trip start                           | SOURCE REVIEWED — departure-clearance gate remains                                   |
| Photo upload, device camera, and manager view                 | NOT TESTED live                                                                      |

No inspection was submitted to a real trip.
