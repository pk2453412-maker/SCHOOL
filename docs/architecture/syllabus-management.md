# Syllabus Management & Teacher Coverage Tracking

Syllabuses (`lms_syllabuses`) separate immutable historical syllabus versions (`lms_syllabus_versions`) into chapters (`lms_syllabus_chapters`) and topics (`lms_syllabus_topics`) with configurable basis-point weights (`weight_bps`).

## Coverage vs. Student Mastery
- Teacher completion (`calculateSyllabusCompletion`) tracks `lms_syllabus_progress` strictly from topic weights and completed topic counts.
- Completed teacher syllabus coverage is explicitly decoupled from individual student mastery (`lms_student_lesson_progress`).
