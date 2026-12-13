# Hostel Management

Hostel records model hostels, buildings, floors, rooms, beds, resident allocations, attendance, leave requests, and gate passes. Existing student records are allocated to physical beds. Attendance and departure authorization are separate events; an attendance record alone cannot authorize a minor's release.

The `/portal/hostel` workflows create facilities and beds, allocate residents, record attendance, submit guardian leave requests through verified linked accounts, and let authorized staff review and release gate passes. Allocation transactions lock relevant bed/student rows and reject overlapping active allocations. Gate-pass issuance records both guardian authorization and a separate staff release actor.

Hostel fees, mess planning, complaints, room/bed transfer UI, return confirmation, checkout/clearance, and finance reconciliation are not implemented in this slice. See [hostel allocation](hostel-allocation.md) for allocation invariants.
