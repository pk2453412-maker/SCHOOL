# Barcode generation and scanning

The barcode unit suite validates Code 128 round-trip decoding and checksum rejection. Six Code 128 symbols on the rasterized Phase 2 sample sheet were independently decoded from `LIB000001` through `LIB000006`. The Android app build includes the Expo Camera module and enables Code 128, Code 39, EAN, UPC and QR for the applicable modes. The native parser rejects arbitrary QR content and sends official student ID data to authorized verification. The isolated live API resolved a fictional active student card and rejected it after revocation.

The Phase 2 sample PDF was rasterized at 180 DPI, inspected and decoded with the repository's installed ZXing decoder. The resumed QA integration's fresh fictional label export was not reached. Browser camera capture after the UI fix and physical printed-label scanning remain blocked or not tested. Source checksum tests, raster decoding, browser capture and physical printed-label scanning are separate results.
