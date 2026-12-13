# Hostel Allocation

An allocation links one school student to one bed for a date interval. The service checks the student's status, the bed and facility's school/branch, interval ordering, bed capacity, and absence of overlapping active allocations while holding transaction locks. A completed or cancelled allocation preserves its historical interval. Future allocations are cancelled rather than assigned an end time before their start.

Database uniqueness and application locking are both required: a browser availability count is advisory and is never the final allocation decision. The present workflow does not provide room transfers, checkout clearance, or fee adjustments. Those changes must retain history and re-run capacity checks.
