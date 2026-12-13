# Private VPS LMS Media Storage & HTTP Range Streaming

LMS course materials, worksheets, feedback attachments, submissions, audio notes, and videos reside exclusively under private tenant storage (`private/schools/<schoolId>/lms/<bucket>/<uuid>`).

## Upload & Playback Controls
- Uploads validate file magic bytes (`inspectUploadedFileSignature`) and enforce per-file (`250 MiB` video, `25 MiB` attachment), daily upload, and school quota limits (`evaluateLmsMediaUploadPolicy`).
- `/api/v1/school/lms/materials/[id]/stream` authorizes tenant classroom access and streams bounded byte ranges (`parseHttpByteRange`, capped at `2 MiB` slices via `fs.open` + `handle.read`) returning `206 Partial Content` without loading whole videos into Node memory or exposing public Nginx paths.
- Heavy video transcoding remains disabled (`transcodingEnabled: false`) and bounded (`maxConcurrentMediaJobs: 1`).
