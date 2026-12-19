# Student Documents Report — Phase 4

**Screen:** `/(student)/documents` (StudentDocumentCenterScreen)
**Related:** `/(student)/id-card`, `/(student)/certificates`, `/(shared)/document-viewer`

## Document Categories

| Category | Source | Items |
|----------|--------|-------|
| Identity Card | `useStudentIdCardAndCerts()` | Digital ID card (card number, session, status) |
| Academic Records | `useStudentExaminations()`, `useStudentResults()` | Admit cards, report cards |
| Certificates & School Documents | `useStudentIdCardAndCerts()`, `useStudentDocuments()` | Certificates, issued documents |
| Fee Receipts | `useStudentFees()` | Payment receipts (policy-gated) |
| Learning Documents | `useStudentAcademics()` materials | Study materials with file assets |

## Document Center Features

- Search input (searches title, category, filename, subject name)
- Filter chips: All, Official, Academic, Learning
- Unified list view with category-specific section headers
- Each item: title, subtitle (metadata), file-type icon, chevron, document viewer navigation

## Document Viewer (`/(shared)/document-viewer`)

Shared component with secure path parameters:
- title: display title
- path: API path to document
- mimeType: document MIME type
- sensitive: "1" for confidential documents (ID cards, certificates, report cards)

## ID Card (`/(student)/id-card`)

From `StudentIdCardAndCertsResponse.idCard`:
- Front: school name/logo, student photo, name, class/section, admission/roll number, session, card number, validity
- Back: QR verification matrix (reference code only — no PII), footer text, branch
- Full-screen modal view
- Official PDF download (studentIdCardPdf)
- Preserves official light appearance even in dark mode
- Front/back toggle

## Certificates (`/(student)/certificates`)

From `StudentIdCardAndCertsResponse.certificates`:
- certificateType, certificateNumber, status, signatoryName/Title, issuedDate
- hasPdf, pdfUrl
- PDF download for issued certificates

Certificate requests:
- Types: Bonafide, Character, Achievement, Participation, Transfer
- Purpose/remarks input
- Submitted via `POST /api/v1/school/self-service/requests` (category: DOCUMENT_REQUEST)
- Request history with status and resolution notes
- Notice: "Official certificates require school administration review and cannot be self-issued"

## Documents (`useStudentDocuments()`)

- id, title, category, status, createdAt, fileAssetId, fileName
- Secure document file access via `studentDocumentFile(id)`
- Status indicator per document

## Security

- No confidential documents persisted in unprotected storage
- Secure document access via authenticated API paths
- No exposure of private storage URLs or authentication tokens in document URLs
- Sensitive documents flagged in document viewer
- Official PDFs/image previews preserve issued appearance (not inverted for dark mode)