# Document verification tests

| Check | Result |
|---|---|
| Public private-file upload: PDF/JPEG/PNG/WEBP, signature and size checks | Source found; not executed against isolated storage/DB |
| Application association on submission | Source found; DB association not run |
| Maximum six document references | Schema and wizard enforce six |
| Staff private download permission | Source found; branch-scoped application document lookup added; authenticated download not run |
| Verify, reject, reason, correction request, resubmission history | FAIL / missing in admission document model/API/UI |
| Android camera/gallery/PDF preview and large-file behavior | Not verified; no native device session |

Uploaded files are described as received, not verified. Test documents were not created or uploaded during this run.
