# 03 — Principal Feature Parity & Navigation (Phase 06)

Machine-readable source: [02_PRINCIPAL_FEATURE_PARITY.json](file:///c:/Users/i-Windows/Documents/BOT/docs/mobile/phase-06-principal/02_PRINCIPAL_FEATURE_PARITY.json).

## 5 Bottom Tabs (EN + HI)
| Tab | File | English | Hindi |
| --- | --- | --- | --- |
| `index` | `app/(principal)/index.tsx` | Home | होम |
| `academics` | `app/(principal)/academics.tsx` | Academics | शिक्षण |
| `people` | `app/(principal)/people.tsx` | People | लोग |
| `approvals` | `app/(principal)/approvals.tsx` | Approvals | स्वीकृतियाँ |
| `more` | `app/(principal)/more.tsx` | More | अधिक |
| `reports` (hidden) | `app/(principal)/reports.tsx` | Reports | रिपोर्ट |
| `syllabus` (hidden) | `app/(principal)/syllabus.tsx` | Syllabus Progress | पाठ्यक्रम प्रगति |

- `route-policy.ts` authorizes `/(principal)/people` (`canViewPeople || canViewStudents || canViewEmployees`) and `/(principal)/syllabus` (`canViewAcademics || canViewHomeworkPlans`), blocking `TEACHER` and `STUDENT`.
- `role-registry.ts` `PRINCIPAL.bottomTabs` updated to match `Home`/`Academics`/`People`/`Approvals`/`More`.
