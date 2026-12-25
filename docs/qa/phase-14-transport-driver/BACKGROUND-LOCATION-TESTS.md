# Android background location tests

| Check                                                | Result                                                                           |
| ---------------------------------------------------- | -------------------------------------------------------------------------------- |
| Android background permission in app config/manifest | SOURCE REVIEWED — configured with location foreground service                    |
| Task Manager task defined at module load             | SOURCE REVIEWED                                                                  |
| Native foreground service                            | SOURCE REVIEWED — service notification and stop-on-destroy configuration present |
| Existing task guard before start                     | SOURCE REVIEWED — checks `hasStartedLocationUpdatesAsync`                        |
| Background permission denied                         | PASS (source/typecheck) — falls back to foreground and explains the limitation   |
| Stop on completion, consent stop, auth epoch change  | SOURCE REVIEWED — native stop requested and controller cleanup retained          |
| Screen lock/app background/app process death         | BLOCKED — physical Android device unavailable                                    |
| Physical GPS accuracy, battery, mobile data          | BLOCKED — not measured                                                           |

`adb` was unavailable in the environment and there was no connected Android device. Static configuration is not evidence of physical background operation.
