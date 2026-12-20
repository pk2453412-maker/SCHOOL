# Barcode generation and scanning

The barcode unit suite validates Code 128 round-trip decoding and checksum rejection. The Android app build includes the Expo Camera module and enables Code 128, Code 39, EAN, UPC and QR for the applicable modes. The native parser rejects arbitrary QR content and sends official student ID data to authorized verification. The live API resolved a fictional student card and rejected it after revocation.

The Phase 2 sample PDF was rasterized at 180 DPI, inspected and decoded with the repository's installed ZXing decoder. It returned six Code 128 values from LIB000001 through LIB000006. The QA integration also requests fresh fictional labels. Source checksum tests, raster decoding, browser capture and physical printed-label scanning are separate results.
