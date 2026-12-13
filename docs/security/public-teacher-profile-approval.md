# Public Teacher Profile Approval Workflow

Promoting an internal active teacher to the school's website faculty showcase (`createPublicTeacherCmsDraft` -> `POST /api/v1/school/employees/[id]/public-profile`) operates strictly through human CMS review:

- Only active teachers (`is_teacher = true` and `status = 'ACTIVE'`) qualify.
- Only approved public fields (`display_name`, `designation`, `department`, `subject_specialization`, `highest_qualification`, `biography`) are synced into `public_staff_profiles` with status forced to `DRAFT` and `linked_employee_ref = employeeId`.
- Private phone numbers, home addresses, identity documents, compensation records, bank details, and performance reviews are never copied to public CMS tables.
