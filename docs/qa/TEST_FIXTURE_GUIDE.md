# QA fixture guide

The fixture contract is limited to fictional QA schools: Arclivo QA Academy, Bluebell QA Public School, and Horizon QA Campus. Fixtures must use reserved local domains, deterministic keys, valid relationships, and explicit ownership markers. Fixture loading must use approved domain services or a development-only fixture builder and must be idempotent.

No fixture loader is implemented in this checkout. No QA schools, students, guardians, employees, or role accounts were created. The existing Sunrise Public School demo and the ordinary local database were left untouched.

The school provisioning route/API is not available as an authorized test fixture path in the current local evidence. Do not insert tenant records manually to make browser onboarding appear to pass. Fixture implementation is blocked until the dedicated QA database is available and a legitimate provisioning/seed path is selected.
