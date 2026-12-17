-- Allow the non-owner application runtime role to execute the CMS workflows.
-- Row-level security policies from the CMS migration still scope these grants
-- to verified platform membership or published public-content resolution.
GRANT SELECT, INSERT, UPDATE ON "marketing_articles" TO arclivo_app;
GRANT SELECT, INSERT ON "marketing_article_revisions" TO arclivo_app;
GRANT SELECT, UPDATE ON "legal_documents" TO arclivo_app;
GRANT SELECT, UPDATE ON "legal_document_versions" TO arclivo_app;
