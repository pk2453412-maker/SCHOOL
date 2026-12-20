# iPhone PWA and mobile website

The existing school release manifest, install page and service worker remain the distribution path. The mobile website scans through the browser only when a secure context, a camera and a barcode detector are available. It shows a preview, accepts a single physical barcode and releases the camera on close, background, completion or timeout. The input accepts a typed barcode or keyboard scanner when the browser lacks camera support.

The browser test checks an isolated authenticated session at phone widths. Physical iPhone Safari, installed standalone mode and iPhone camera capability require a device. See the final verification matrix for executed results.
