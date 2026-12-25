# Marks calculation verification

**Status: PARTIALLY VERIFIED**

The shared calculation suite covers 55 named scenarios for boundaries, decimal rounding, weighted components, absence, exemptions, missing marks, grace marks, ranking, GPA, supplementary attempts, immutable publication and result hashes. Phase 12 adds deferred-assessment incompleteness coverage.

Independent example: for a deferred 100-mark compulsory subject with no marks, expected published-result eligibility is **incomplete** and no numeric score is finalized. Actual shared result and weighted-preview status is `INCOMPLETE`; the result is not considered ready for publication. Live student-record comparisons were blocked.
