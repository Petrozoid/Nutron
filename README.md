# Nutron Vault

Nutron is a local-first password vault prototype for Windows and mobile. It stores account details, recovery information, links, images, and custom fields in an encrypted vault file you control. You can open the file from your device or cloud storage, and add an extra password layer to individual items. The installable web app stores entries in a portable `.nutron` file. It has no Nutron account or automatic cloud sync. The app uses the N inside the shield as its browser-tab and installed-app icon.

Nutron is licensed under the MIT License. See [LICENSE](LICENSE). QR decoding uses jsQR 1.4.0 under Apache License 2.0; see [jsQR-LICENSE](jsQR-LICENSE).

## Run on Windows

Install Node.js, then double-click `Run-Nutron.cmd`. Open `http://127.0.0.1:8765` in a current browser. Keep the terminal window open while using the app. In a Chromium browser, use the browser’s install option to add it as an app.

## Use on mobile with GitHub Pages and Box

GitHub Pages can serve the static app over HTTPS. Create a GitHub repository, then upload these app files to the repository root: `index.html`, `app.js`, `jsQR.js`, `nutron-icon.png`, `styles.css`, `extras.css`, `manifest.webmanifest`, `sw.js`, and `nutron-logo.png`. In the repository’s **Settings → Pages**, publish from the `main` branch and `/(root)`. Open the Pages address GitHub provides on your phone and choose the browser’s **Add to Home Screen** option.

GitHub Pages sites are publicly available. Upload the Nutron app files only; never upload your `.nutron` vault to the repository. Keep the encrypted vault file in Box. In Nutron, choose **Launch local vault** to select a vault through your phone’s file picker. When Nutron runs locally on Windows, **Launch web vault** can retrieve public Google Drive, Box, and MediaFire share links through the local server. On a static GitHub Pages site, deploy the included Cloudflare Worker using [CLOUDFLARE-WORKER-DEPLOY.md](CLOUDFLARE-WORKER-DEPLOY.md). The Worker address is already built into this Nutron release, so you don’t need to enter it in the app. Links that require signing in or have restricted permissions cannot be fetched. After editing a remote vault, tap **Save file**, then upload the downloaded updated file to Box or your other provider. Cloud edits do not sync automatically.

The app is designed to work offline after its first successful load. This prototype does not provide a native app-store package.

## Entry fields

Entries support an optional title, account name, username, password, multiple email addresses, phone number, required website link, selectable recovery information (Recovery code, Recovery key, Passphrase, Backup code, or Backup key), notes, image attachments, a custom site icon, and user-defined additional fields. If the title is blank, Nutron uses the website hostname. Nutron detects a site logo when possible; you can also choose a custom icon image for an entry, which is stored in the encrypted vault and shown on its card. Email addresses, phone numbers, and website links can be opened from an entry card. Passwords have a copy button. Each item can also be protected with a separate password.

## Authenticator

The Authenticator creates standard TOTP codes from a Base32 secret or an `otpauth://totp` URI. It supports add, edit, delete, copy, six- or eight-digit codes, SHA-1/SHA-256/SHA-512, and configurable periods from 10 to 300 seconds. Secrets are stored inside the encrypted vault. QR scanning uses the browser’s `BarcodeDetector` when available and a bundled JavaScript decoder otherwise, including in Firefox. Camera access still depends on browser permission. The same decoder supports importing QR images from the gallery.

## Vault use

Create a vault using a long password, then press **Save file** once to choose where to store it. In browsers that support writable file access (such as current Chrome and Edge), later entry and authenticator changes are encrypted and saved back to that file automatically. When opening a local vault, choose it with **Launch local vault** in a supported browser to enable automatic saving. Other browsers and vaults launched from a web URL cannot overwrite the source file; use **Save file** to download an updated encrypted copy. Use the same cloud-synced file only on one device at a time to avoid conflicting copies. Keep a separate backup.

The vault file is encrypted with AES-256-GCM. A password is converted to an encryption key using PBKDF2-HMAC-SHA-256 (310,000 iterations) and a random salt. Items with the extra password option get a separate AES-256-GCM encryption layer and separate salt. Images and custom fields are stored inside the encrypted vault. A protected item’s title is visible after the outer vault is unlocked; its other fields and image need the second password.

## Limits

This is a prototype, not an audited password manager. The app cannot recover lost passwords. Anyone with access to an unlocked device or a compromised browser may be able to read vault contents. Use a unique strong vault password, lock the app when finished, and keep the vault file backed up. A cloud provider still sees the encrypted file and its size and update times.




