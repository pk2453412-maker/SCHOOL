# Website Version History & Structural Diff Comparison

## Version Control Capabilities
- Routes: `/portal/website/versions`, `/portal/website/versions/[releaseId]`, `/website/versions/*`, `/admin/websites/[websiteId]/versions`, and `/admin/websites/[websiteId]/versions/[releaseId]`.
- `compareWebsiteReleases(previousSnapshot, candidateSnapshot)` computes page additions/removals, section additions/removals/reordering, theme changes, header/footer/navigation changes, SEO overrides, CMS collection binding updates, and media asset deltas.
- UI components: `ReleaseHistoryTable`, `ReleaseComparison`, and `ReleaseTimeline`.
