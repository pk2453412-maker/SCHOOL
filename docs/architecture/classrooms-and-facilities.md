# Classrooms & School Facilities

- **Classrooms (`classrooms`)**: Branch-scoped physical spaces classified by `ClassroomType` (`STANDARD_CLASSROOM`, `SCIENCE_LAB`, `COMPUTER_LAB`, `LIBRARY`, `MUSIC_ROOM`, `ART_ROOM`, `AUDITORIUM`, `SPORTS_FACILITY`, `EXAMINATION_HALL`, `OTHER`), seating capacity, shared-pool flag, and custom availability schedules.
- **Conflict Prevention**:
  - `ROOM_OVERLAP`: Prevents simultaneous booking of exclusive rooms across overlapping wall-clock intervals `[startMinute, endMinute]`.
  - `ROOM_CAPACITY_EXCEEDED`: Validates section or teaching group student counts against classroom capacity.
  - `INVALID_ROOM_TYPE`: Enforces laboratory/specialized room compatibility when required by curriculum subjects.
