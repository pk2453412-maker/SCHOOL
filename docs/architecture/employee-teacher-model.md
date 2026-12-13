# Employee & Teacher Unified Master Model

Teachers in Arclivo School Cloud are permanent `employees` (`is_teacher = true`) extended by a `1:1` `teacher_profiles` record (`subject_expertise`, `grade_levels`, `certifications`, `highest_qualification`, `years_teaching_experience`, `is_class_teacher_eligible`).

- Rejoining personnel retain their master `employees` identity and receive a new `employment_records` row (`is_rejoin = true`).
- Employee codes are allocated strictly through `allocateHrmsSequence` (`nextTenantNumber`) with configurable per-school prefixes (`EMP-`, `TCH-2027-`) and never derived from row counts.
- Designations (e.g., `Principal`, `HR Manager`) never automatically grant system RBAC privileges; system access requires explicit Phase 05 `role_assignments`.
