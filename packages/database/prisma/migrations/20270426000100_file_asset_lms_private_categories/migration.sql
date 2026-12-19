ALTER TABLE "file_assets" DROP CONSTRAINT IF EXISTS "file_assets_visibility_category_check";

ALTER TABLE "file_assets"
  ADD CONSTRAINT "file_assets_visibility_category_check" CHECK (
    (
      "visibility" = 'PUBLIC' AND "category" IN (
        'BRANDING',
        'BANNERS',
        'WEBSITE',
        'GALLERY',
        'DOWNLOADS',
        'DISCLOSURES',
        'VIDEOS',
        'WEBSITE_CMS'
      )
    ) OR (
      "visibility" = 'PRIVATE' AND "category" IN (
        'STUDENTS',
        'TEACHERS',
        'STAFF',
        'DOCUMENTS',
        'RECEIPTS',
        'REPORT_CARDS',
        'CERTIFICATES',
        'SUPPORT',
        'WEBSITE_CMS',
        'ACADEMICS',
        'ATTENDANCE',
        'FINANCE',
        'PAYROLL',
        'EXAMINATIONS',
        'LMS',
        'LIBRARY',
        'COMMUNICATION',
        'REPORTS'
      )
    )
  );
