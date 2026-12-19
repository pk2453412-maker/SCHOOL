# Student Privacy Report — Phase 4

**App may be used by children.** Privacy protections implemented throughout.

## Data Minimization

- Only authenticated student's own records accessible (SELF scope)
- No other student's information exposed anywhere in the app
- No public student profiles
- Guardian information shown only where linked and permitted (name, relationship, contact method — no private addresses/phones)
- Teacher information limited to: name, subject, official email, class — no personal phone numbers or addresses
- Financial information: read-only fee summary for students (no payment actions); guardian financial data completely excluded
- No unnecessary location collection
- No advertising trackers
- No unnecessary third-party analytics

## Protected Data Categories

| Data | Protection |
|------|-----------|
| Student photograph | Authorized binary URI with Bearer token, not embedded in URLs |
| Attendance records | Own records only, backend-enforced |
| Examination results | Published results only, own records only |
| Guardian information | Name and relationship only, where permitted |
| Documents | Secure API paths, sensitive flag in viewer |
| QR codes | Reference code only, no PII |
| Communication | School-moderated channels only, no student-to-student messaging |

## Communication Safeguards

- No unrestricted student-to-student messaging
- Teacher communication via moderated class discussions and support requests
- No personal contact information exposed
- Fictional local communication during testing only

## Consent and Policy

- Preserves school and guardian consent requirements
- Leave requests respect guardian submission/approval policies
- Students cannot approve their own leave requests
- Students cannot directly modify official enrollment records
- Students cannot directly edit official attendance records
- Students cannot independently issue official certificates
- Profile corrections go through school office approval workflow

## Sensitive UI

- Official ID card and PDF previews preserve issued appearance (no dark mode inversion)
- Fee information is read-only and policy-gated
- No addictive engagement mechanics or unnecessary gamification

## Test Verification

- `mobile-student-security.test.ts` verifies: own-record-only access, other schools' records protected, unpublished content inaccessible, administrative screens rejected, logout clears sensitive data
- Route policy guards reject all non-student route groups for STUDENT sessions
- Deep link validation rejects credential-smuggling parameters