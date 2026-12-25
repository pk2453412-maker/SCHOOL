# Emergency workflow tests

Emergency and incident screens/APIs are present on Android and in website sections. Existing backend regression confirms an emergency alert notifies authorized administrators and returns a non-replacement disclaimer.

| Case | Expected | Actual / status |
| --- | --- | --- |
| Synthetic emergency service behavior | Notify configured admin path; do not imply vehicle replacement | PASS — service test with mocks |
| Physical SOS, SMS, email or WhatsApp | No real dispatch during QA | NOT TESTED; no real alert was triggered |
| Incident assignment/resolution and parent updates | Preserve authorization and history | NOT TESTED end to end |

No real emergency alert or external notification was sent.
