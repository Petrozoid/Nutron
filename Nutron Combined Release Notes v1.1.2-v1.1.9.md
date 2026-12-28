# Nutron Combined Release Notes

## Updates from v1.1.2 through v1.1.6

### Nutron v1.1.2 — Automatic vault saving
- Entry and authenticator changes are encrypted and saved automatically to local vault files in browsers with writable file access.
- New vaults need an initial **Save file** to choose a destination. Other browsers and remote vaults can use **Save file** to download an updated copy.

### Nutron v1.1.3 — Custom site icons
- Added an optional custom icon image for each vault entry. Icons are stored inside the encrypted vault and displayed on the entry card.

### Nutron v1.1.4 — Local cloud link loading
- Added local server fetching for public Google Drive, Box, and MediaFire share links to avoid browser CORS blocks when Nutron runs locally.

### Nutron v1.1.5 — GitHub Pages cloud link support
- Added a Cloudflare Worker and deployment guide for public cloud share links from the static GitHub Pages app.

### Nutron v1.1.6 — Built-in Worker address
- Built the deployed Worker URL into Nutron, so **Launch web vault** no longer asks for it.
- The user must publish the v1.1.6 app files to GitHub Pages after deploying the Worker.

Remote vault edits still need to be saved and uploaded to the cloud provider; the relay does not sync changes back automatically. Cloud share links must be public and accessible without signing in.

### Nutron v1.1.7 — Keep the relay URL out of user-facing text
- Removed the Worker address from the user-facing deployment guide. Launch web vault uses its built-in address automatically.

### Nutron v1.1.8 — Cross-browser Authenticator QR scanning
- Added a bundled jsQR fallback for browsers without `BarcodeDetector`, including camera scanning and QR image import.
- Kept native QR detection where available.

### Nutron v1.1.9 — Default N shield icon
- Added a favicon and installed-app icon that use only the N emblem inside the shield.
