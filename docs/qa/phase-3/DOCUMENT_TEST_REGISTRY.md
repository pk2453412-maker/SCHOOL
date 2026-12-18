# Document test registry

`packages/students/qa/phase3-document-artifacts.qa.ts` invokes the existing production student document renderers with fictional static fixtures. The run generated 10 ID card PDFs, 12 certificate PDFs, 1 three-page bulk certificate PDF, 1 two-page A4 duplex print PDF, 20 ID card PNG faces, 12 certificate PNGs, and 1 A4 print preview PNG. Each generated file is listed with format, template ID, page count or raster dimensions in the run's `documents/results.json`.

No database connection, `.env` loading, issued-document record, or existing sample output is used. Employee, academic report card, invoice, receipt, and payslip renderers were not exercised by this artifact run.
