# Arclivo public website · Phase 6 review

The local Chromium review covered **302 public URLs** at **1366, 1024, 768, 390 and 320 CSS pixels**. [Route results](routes.csv) include the final result after each fix. Blank accessibility cells mean the route was outside the axe sample.

| Check | Result |
| --- | --- |
| Routes | All 235 sitemap entries, 59 help categories and alternate paths, 3 policy aliases and 5 confirmation pages returned HTTP 200. |
| Layout | 1,510 viewport checks. No remaining main-content right-edge overflow flags. The public Studio mobile preview now fits 320px. |
| Images and metadata | Each route had one main landmark, a title and description. No missing alt attributes or broken visible, loaded images were flagged in main content. |
| Accessibility | axe-core found no violations in the main content of the 24 sampled pages using WCAG 2.0 and 2.1 A and AA tags after fixes. This is an automated sample. |
| Engineering | All 88 marketing tests in 12 files passed, including 8 new tests. Web TypeScript and scoped ESLint exited successfully. Tooling printed existing Vite configuration and Next pages-directory notices. |

### Browser checks

- Checked topic filters, search, empty states and reset actions in Blog, Resources and Help. Checked Hindi Help, mobile Docs title matching, FAQ expansion, policy navigation and print styling.
- Verified the policy review notice stays visible when printing and the print button and contents menu disappear. Policy text and review status are unchanged.
- Compared main-content links with the public route list outside the embedded Studio and template previews. Login and partner account destinations were excluded. The Studio login action intentionally stays in the preview. Thirteen templates and two Studio pages include an extra heading from the embedded school preview.
- Checked reduced motion, eager image counts and initial layout shifts on 15 routes. A first Book Demo load showed a shift of 0.73. The fallback now reserves space. Three subsequent checks at desktop and phone widths after the change measured less than 0.001 each. Local development compilation affected load times.

### Visual review

| Section | Desktop | Mobile |
| --- | --- | --- |
| Blog | [Featured article](blog.jpg) | [Article](blog-how-to-choose-school-management-software-phone.jpg) |
| Resources | [Guide](resources-practical-guide-to-digital-school-management.jpg) | [Index](resources-phone.jpg) |
| Help | [Topics](help.jpg) | [Article](help-school-login-and-workspace-switching-phone.jpg) · [Hindi](hindi-help.jpg) |
| Documentation | [Reader](docs.jpg) | [Search](docs-open.jpg) |
| Legal | [Privacy](privacy.jpg) | [Privacy](privacy-phone.jpg) |
| Academy | [Lessons](academy.jpg) | [Lesson](academy-introduction-to-arclivo-school-cloud-phone.jpg) |

### Scope

This was a local development review. Production build, deployment, live submissions, authenticated portals, account screens, native apps and cross-browser certification were outside this run. Some long-form material remains in English. Draft policies still need the indicated approvals.

