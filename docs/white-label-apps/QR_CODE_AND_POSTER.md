# QR codes and installation poster

Authorized school administrators download PNG and SVG QR codes from `/portal/settings/mobile-app`. Codes point to the verified school’s general, Android or iPhone guide on stable HTTPS paths. The PDF generator uses the project’s PDFKit and a local QR encoder, with the approved school logo when available. The poster is generated after authorization and returned privately without persistent public storage.

Poppler verified a one-page A4 fixture. The page was visually inspected, and an independent decoder recovered `https://sunrise.example.test/download-app` from the rendered poster. A real-school print-and-camera test remains open.
