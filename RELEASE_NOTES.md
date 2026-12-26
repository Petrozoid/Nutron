# Nutron v1.0.4–v1.1.0

## What's new

- Added an Authenticator workspace with TOTP code generation, countdown, and copy controls.
- Added three account setup options: import a QR code image from the gallery, enter details manually, or scan a QR code with the camera.
- Recognizes issuer and account names embedded in `otpauth://totp` QR codes.
- Automatically loads provider logos for recognized issuers, including Google, Microsoft, Facebook, and Amazon. Custom issuers can use their domain name; otherwise Nutron shows an initial.
- Added authenticator account editing and deletion. Authenticator secrets are stored in the encrypted vault.
- Renamed **Open a vault file** to **Launch local vault** and **Open vault by URL** to **Launch web vault**.

## Notes

Gallery import and camera scanning use the browser's `BarcodeDetector` API and require a compatible browser. Provider logos load from an online favicon service, so they require an internet connection and the service can see the logo request. Manual authenticator entry remains available without QR scanning.
