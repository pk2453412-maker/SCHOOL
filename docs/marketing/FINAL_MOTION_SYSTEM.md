# Final Motion System

The existing marketing motion uses CSS and the installed Motion dependency. Global reduced-motion CSS in `apps/web/src/styles/globals.css` reduces transition and animation duration and changes smooth scrolling to auto. Campus conduit animation remains decorative; state selection and all text details are available without animation.

This Phase 4 pass did not add a mandatory loading screen, scroll hijacking, or new animation sequence. Motion performance and offscreen animation cost were not profiled in a production browser. See [the performance report](FINAL_PERFORMANCE_REPORT.md).
