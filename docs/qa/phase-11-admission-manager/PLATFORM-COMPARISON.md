# Website, PWA and Android comparison

| Workflow | Website | PWA | Android | Evidence / limitation |
|---|---|---|---|---|
| Application overview/search/status | Available | Same website route | Available with native list/filter UI | Source review; no authenticated school session. |
| Application detail/review/reject | Available | Same website route | Basic status actions | Shared review API; live permission and database behavior not run. |
| Convert approved application | Web service/API | Same website API | Detail action calls conversion API | Conversion requires approved status; DB integration not run. |
| Enquiry list/follow-up status | Available | Same website route | Available with status filters | No separate interview/callback calendar found. |
| Admission configuration | Website CMS | Same CMS route | No dedicated native settings screen found | Role permission exists; branch/session details require DB verification. |
| Public online application | Public website | Same responsive website page | Opens externally; no native applicant flow found | Registry and wizard covered by unit tests; no browser session. |
| Draft save/resume | Not implemented in public wizard | Not implemented | Not implemented | Refresh can lose an unsubmitted form; no draft model/API found. |
| Document upload | Public website upload | Same responsive form | Staff can see attached document metadata | No admission-side verify/reject/resubmit actions or status model found. |
| Interview/entrance exam/merit/waitlist | Not found in admission workflow | Same | Not found | No Admission Manager route/API/model found. |
| Admission payments/receipts | Not found as admission-specific flow | Same | Not found | No safe sandbox payment workflow found. |
| Class allocation | Conversion/enrollment services exist | Same API | Conversion sends class and session | Section/capacity constraints require isolated PostgreSQL integration. |
| Parent account | Guardian record/relationship is created on conversion | Same API | Same API | No parent-user provisioning or invitation in conversion path. |
| Offline admission operations | Online APIs only | Service worker provides general shell behavior | API-backed screens | No offline admission queue or conflict reconciliation found. |

PWA rows refer to the existing responsive website/PWA shell, not an independently implemented admission client. Build success alone would not establish install, offline or runtime parity.
