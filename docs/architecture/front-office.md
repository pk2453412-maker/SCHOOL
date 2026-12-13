# Front Office

Front-office records cover visitor check-in/out, appointments, student pickup releases, and lost-and-found items. Visitor passes use opaque random tokens and expire after 12 hours. Check-in and check-out store the responsible actor and timestamp. Only necessary visitor details are collected in the current form.

Guardians can request an early pickup only through an active linked guardian account and a verified student-guardian relationship marked as authorized for pickup. A front-office staff member must separately verify identity and release the student; the guardian cannot release their own request. Lost-and-found claims require a separate staff review before return.

Appointments support a locked, audited transition from requested to confirmed, then completed, cancelled, or no-show. Cancellation and no-show require a reason; completion and no-show cannot be recorded before the scheduled time. The current UI does not support rescheduling, a QR scanner or public pass verification endpoint, guardian pickup request listing, or an external identity document store. Pass expiry is displayed but does not substitute for a physical safeguarding check.
