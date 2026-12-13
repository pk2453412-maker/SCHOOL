# Development Attendance & Leave Playground

- **Route**: `apps/web/src/app/dev/attendance/page.tsx` rendering `DevAttendancePlayground`.
- **Production Safety Guard**: Calls `notFound()` strictly whenever `process.env.NODE_ENV === "production"`, preventing non-production demonstration controls from reaching live deployments.
- **Fictional Scenarios**: Exercises real `@arclivo/attendance` and `@arclivo/leave` calculations across three fictional multi-campus institutions (`Aurora International School`, `Pinecrest STEM Academy`, and `St. Jude's High School`) including overnight shift calculations, provisional student attendance percentages, holiday-excluded leave calculations, and non-color status badges.
