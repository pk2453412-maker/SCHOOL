# Missing features and platform limits

| Item                                               | Status                                   | Notes                                                                                                                                     |
| -------------------------------------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| PWA background GPS                                 | Platform limitation                      | Browser geolocation is foreground-only in the current web implementation. The UI states this.                                             |
| Android background GPS on a physical device        | Blocked verification                     | Source and Android permissions/service configuration exist; no `adb` command or connected device was available.                           |
| In-app road-following navigation                   | Not implemented in reviewed driver route | The driver can view route/stop data and open external driving directions. Straight-line ETA/deviation helpers are not road-routing proof. |
| Live website/PWA and Android session validation    | Blocked                                  | No authenticated synthetic driver session or isolated QA database credentials were available.                                             |
| Real-time parent/Transport Manager synchronization | Partially verified                       | Shared records and queries were reviewed and delayed-trip filters fixed; no running multi-role session was available.                     |
| Battery/data consumption numbers                   | Not measured                             | Requires a physical Android device and controlled trip duration/network.                                                                  |
| Screenshot evidence                                | Blocked                                  | Screenshot directories contain notes; no authenticated test session or device screen was available.                                       |
| Driver-only maintenance administration             | Not applicable                           | Driver reporting is present; maintenance scheduling/clearance remains a Transport Manager responsibility.                                 |
| Real notification delivery                         | Not tested                               | No SMS, email, WhatsApp, parent, or dispatch notification was triggered.                                                                  |

No missing function was filled with dummy production behavior. Existing school approval and passenger handover gates remain in force.
