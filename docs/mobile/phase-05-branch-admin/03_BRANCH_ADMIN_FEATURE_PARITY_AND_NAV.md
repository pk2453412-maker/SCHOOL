# 03 — Branch Admin Feature Parity & Navigation (Phase 05)

Machine-readable source: [02_BRANCH_ADMIN_FEATURE_PARITY.json](file:///c:/Users/i-Windows/Documents/BOT/docs/mobile/phase-05-branch-admin/02_BRANCH_ADMIN_FEATURE_PARITY.json).

## 5 Bottom Tabs (EN + HI)
| Tab | File | English | Hindi | Scope Rule |
| --- | --- | --- | --- | --- |
| `index` | `app/(branch)/index.tsx` | Home | होम | Disabled fetches & safe state if `!hasActiveBranch` |
| `people` | `app/(branch)/people.tsx` | People | लोग | Passes `branchId` to students/employees endpoints |
| `operations` | `app/(branch)/operations.tsx` | Operations | संचालन | Searchable 3-group hub; hides sessions/website/billing/users |
| `reports` | `app/(branch)/reports.tsx` | Reports | रिपोर्ट | Scoped query keys by `branchId` |
| `more` | `app/(branch)/more.tsx` | More | अधिक | Conditional `My Workspace` only with employee identity |
| `profile` (hidden) | `app/(branch)/profile.tsx` | Branch Profile | शाखा प्रोफ़ाइल | Read-only current branch profile |

## Infrastructure & Maintenance Note
A dedicated `facilities` / `maintenance` backend API is **not present** in `apps/web/src/app/api/v1/school/`; documented honestly as `NOT_IN_EXISTING_BACKEND` rather than fabricated.
