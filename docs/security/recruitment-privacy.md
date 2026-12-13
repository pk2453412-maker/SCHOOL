# Recruitment Data Privacy

- Internal interview notes (`recruitment_interview_feedback.private_notes`) and reviewer assessments require `hr.recruitment.view` / `hr.recruitment.manage` and are never exposed on public career pages.
- Public job openings require separate CMS approval (`job_openings.status`) distinct from internal `recruitment_requisitions` approval.
- Rejected and withdrawn candidates are retained strictly for audit/retention windows without public exposure or unreviewed automated rejections.
