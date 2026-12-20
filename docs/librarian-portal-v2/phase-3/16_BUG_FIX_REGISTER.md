# Phase 3 bug register

| Confirmed issue | Correction | Regression evidence |
|---|---|---|
| Librarian login landed on the generic employee dashboard | Resolve Librarian profile from authenticated bootstrap and open the dedicated tabs | Mobile routing suite |
| Catalog result did not open a book record | Added the authorized title and copy detail reads and scoped physical inventory counts by branch | Mobile typecheck, library API integration |
| Scan rendered raw verification data and did not continue to circulation | Added scanner modes, authorized lookups, copy/member details and confirmation | Scanner input suite and isolated library API checks |
| Retry could repeat a renewal after the due date changed | Mobile supplies the reviewed due date and the ERP checks it within the locked transaction | Isolated API check |
| Student and parent views could omit a loan for another active membership | Read authorized membership loans across libraries and select the matching membership for reservations | Student/parent regression tests and isolated API check |
| Camera stream on the website could remain open when leaving the screen | Added an inline preview and release on close, completion, background or navigation | Mobile website QA |
| Android CMake started too many concurrent workers for this machine | Limit Windows Ninja compilation independently of Gradle workers and retry using JDK 17 | Android build log |
| Loading the native NetInfo library from the shared desk broke the nonnative UI suite | Move the connection check to the dedicated mobile screens | Full mobile regression suite |

The final matrix records executed results and distinguishes them from planned device checks.
