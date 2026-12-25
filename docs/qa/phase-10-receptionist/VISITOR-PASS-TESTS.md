# Visitor pass tests

| Check | Evidence | Result |
|---|---|---|
| Check-in creates opaque pass token with expiry | Front Office service source inspection | PARTIALLY VERIFIED |
| Android displays a QR verification code and scanner accepts a pass token | Phase 09 component test 4 and visitor screen source | PASS (component/source) |
| QR scan using device camera | No emulator/device | BLOCKED |
| Barcode decoding, pass PDF/image, print, reprint/cancel/expiry preview | No corresponding generated-document flow found; expiry is part of record | NOT IMPLEMENTED / BLOCKED |
| Real sample pass document | Not generated to avoid implying a PDF workflow exists | NOT APPLICABLE |

