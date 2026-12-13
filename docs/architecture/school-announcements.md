# Targeted & Emergency School Announcements

- **Internal Announcement Engine**: `SchoolAnnouncement`, `AnnouncementAudience`, and `AnnouncementAcknowledgement` (`comm_announcements*`) govern internal campus circulars separately from public website CMS notices.
- **Emergency Permission Enforcement**: `assertCanPublishAnnouncement` strictly separates routine `school.announcements.publish` broadcasts from `isEmergency: true` / `EMERGENCY` alerts, which require explicit `school.communication.send_emergency` permission and audit logging (`communication.emergency.published`).
- **Acknowledgement Tracking**: Required-read circulars enforce idempotent `(school_id, announcement_id, user_id)` acknowledgement rows without duplicating notifications.
