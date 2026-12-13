# Recruitment Pipeline & Atomic Candidate Conversion

The recruitment pipeline (`apps/web/src/server/hrms/hrms-recruitment.service.ts`) extends Phase 14 `job_openings` and `career_applications` without duplicating candidate records:

1. Requisitions (`recruitment_requisitions`) may create `DRAFT` CMS `job_openings`; public publication remains gated by CMS approval.
2. `syncCareerApplicationsIntoPipeline` imports unmapped `career_applications` idempotently (`UNIQUE (school_id, career_application_id)`).
3. Stage transitions validate against `ALLOWED_RECRUITMENT_STAGE_TRANSITIONS`.
4. Interview feedback (`recruitment_interview_feedback`) records private evaluator notes and ratings; automated unreviewed rejection is prohibited.
5. `convertCandidateToEmployee` locks the candidate row (`FOR UPDATE`), checks subscription limits (`staff`/`teachers` capacity via advisory lock) and duplicate warnings, creates the employee and `employee_onboardings` checklist atomically, and sets `converted_employee_id` (`UNIQUE (school_id, converted_employee_id)`).
