# Grading Rubrics & Authoritative Assignment Grading

Reusable rubrics (`lms_grading_rubrics` + `lms_rubric_criteria`) enforce deterministic marks validation (`validateRubricTotals`) in integer hundredths (`toHundredths`) so criterion maximums reconcile exactly with total assignment marks.

## Grading Lifecycle
- Teachers save reviewed draft scores (`lms_assignment_grades`) or publish feedback (`AssignmentFeedback`) with `isFeedbackPublished`.
- Unpublished draft scores and internal comments are stripped from student and linked-guardian queries until published.
