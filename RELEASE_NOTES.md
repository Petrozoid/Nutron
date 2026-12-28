𝑾𝒉𝒂𝒕'𝒔 𝒏𝒆𝒘







* Added a Cloudflare Worker option so the GitHub Pages app can load public Google Drive, Box, and MediaFire share links without browser CORS access.



* Added a browser setting for the deployed Worker URL and a dashboard deployment guide.


## Nutron v1.1.6

- Built the deployed Cloudflare Worker address into the app so Launch web vault no longer asks users to enter it.
- Removed the Worker address setting from the Launch web vault dialog.

## Nutron v1.1.7

- Removed the Worker address from the user-facing deployment guide. Launch web vault continues to use the built-in address automatically.

## Nutron v1.1.8

- Added a bundled jsQR decoder fallback for camera scanning and QR image import when the browser does not support `BarcodeDetector`.
- Kept the native `BarcodeDetector` path where the browser supports QR codes.

## Nutron v1.1.9

- Added a default browser-tab favicon and installed-app icon using only the N inside the shield.
