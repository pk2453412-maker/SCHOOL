# Camera and barcode implementation

The native scanner uses the installed Expo Camera module and requests permission when the user opens the preview. It closes on blur, background, success in single mode or explicit close. Stock mode stays open for consecutive observations and suppresses rapid repeat callbacks for the same code. Android offers a torch switch. Permission denial and mount failure leave manual entry available.

Camera formats configured for books are Code 128, Code 39, EAN-13, EAN-8, UPC-A, UPC-E and QR. ISBN-10 and ISBN-13 are normalized and checked before catalog lookup. A physical barcode or accession number uses the Phase 2 copy lookup. The official student card format uses the member lookup endpoint.

Camera configuration and the code parsing tests are software evidence. Consult the final matrix for hardware evidence.
