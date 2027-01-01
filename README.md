# Nutron Vault

Nutron is a local-first password vault prototype for Windows and mobile. It stores account details, recovery information, links, images, custom fields, and remembered site icons in a portable encrypted `.nutron` file. Nutron has no account service and does not provide automatic cloud synchronization.

## Features

- Vault entries are automatically sorted alphabetically by their displayed name, regardless of capitalization. Search results use the same order.
- Save usernames, passwords, multiple email addresses, phone numbers, website links, one or more recovery-information type/value pairs, notes, images, and custom fields. Recovery information and additional fields are saved only with the entry where you add them.
- Add an optional second account-password field for services that require two sign-in passwords. This account field is separate from the extra password layer that encrypts an item.
- Nutron tries to retrieve a website icon automatically. If it cannot, manually add one; Nutron stores it in the encrypted vault and reuses it for entries on the same website, including additional Gmail accounts.
- Add an optional second password layer to individual entries. Their titles remain visible after the main vault is unlocked.
- Use the built-in Authenticator to create rotating TOTP codes from a Base32 secret, an `otpauth://totp` URI, a camera-scanned QR code, or a QR image. Authenticator entries sort alphabetically by issuer or website name, with account name as a tie-breaker; entries without an issuer sort by account name. Search results keep this order. It supports six- or eight-digit codes, SHA-1/SHA-256/SHA-512, and configurable periods from 10 to 300 seconds.
- Copy passwords and open saved email addresses, phone numbers, and website links from entry cards.

## Local vaults

Choose **Launch local vault** with a browser file picker that grants write access. In supported browsers, Nutron autosaves changes directly into the opened `.nutron` file. Nutron does not keep an automatic browser storage copy of your entry data. If the browser does not support writable file access, use **Save file** to export changes; autosaving into the original file is not available in that browser. When creating a new vault, choose **Save file** to create its file before relying on direct autosave.

### Browser recommendation for direct file autosave

Use the latest **Google Chrome** or **Microsoft Edge** for the most reliable direct-to-file autosave. Recent desktop **Opera** versions also support the required file picker APIs. Chrome on Android supports them in recent versions, but mobile file-picker behavior can vary. **Brave** may have file access disabled by default; enabling experimental browser flags is not recommended for a password vault. **Firefox**, **Safari including iPhone/iPad Safari**, and **UC Browser for Android** do not currently provide the required `showOpenFilePicker()` support. Check the current browser support for [`showOpenFilePicker()`](https://developer.mozilla.org/en-US/docs/Web/API/Window/showOpenFilePicker) and [`showSaveFilePicker()`](https://developer.mozilla.org/en-US/docs/Web/API/Window/showSaveFilePicker), because support can change by browser version and device.

Nutron also shows the current save method under the vault title. If it says changes autosave directly to the vault file, the browser granted writable file access. If it says **Save file**, changes are not yet saved to the vault file; use that button after edits. Browsers without writable file access can still open and edit a vault, but they cannot silently overwrite the selected file.

On Windows, run Nutron locally with `Run-Nutron.cmd`, then open `http://127.0.0.1:8765`; no internet connection is needed. On mobile, Nutron can work offline after the web app has loaded successfully once and been cached by the browser. Choose **Launch local vault** and select the vault file from the device. The mobile file picker and offline behavior vary by browser, so keep a separate backup. **Launch web vault** needs a connection to fetch a vault from a cloud link.

## Remote and cloud vaults

Choose **Launch web vault** to fetch a public HTTPS share or download link from a supported provider. Links that require sign-in, are private, or lead to a preview page instead of the vault download may not work. A share link allows Nutron to download the file, but does not grant permission to write back to Google Drive, Box, MediaFire, or another provider. Remote changes are not autosaved to the cloud or browser storage. Use **Save file**, then upload the updated file to the provider. Use one device at a time for the same cloud file to reduce conflicting copies, and keep a separate backup.

## Authenticator

Authenticator secrets are stored inside the encrypted vault, and codes are calculated on the device. QR scan needs camera permission and a browser/device that grants access. The bundled QR decoder supports browsers without native QR detection. Keep setup keys and recovery codes private: anyone who obtains an authenticator secret can generate its codes. Nutron cannot recover a lost vault password or authenticator secret.

## Security and privacy

The vault uses AES-256-GCM encryption. Nutron derives an encryption key from the vault password with PBKDF2-HMAC-SHA-256 using 310,000 iterations and a random salt. An item protected with a second password has a separate AES-256-GCM encryption layer and salt. Nutron writes encrypted vault files and does not create an automatic browser storage copy of entry data. While the vault is unlocked, its contents are decrypted in the browser so the app can display and edit them. The service worker caches app files for offline use, not vault entries.

Use a long, unique vault password on a trusted, updated device and browser. Do not share the password. Lock the vault when finished, keep an encrypted backup in a place you control, and never upload a `.nutron` vault to a public website repository. A cloud provider can still see the encrypted file, its size, and when it changes. Automatic icon retrieval may contact Google and the website that supplies the icon.

Nutron is a prototype and has not had an independent security audit. Encryption helps protect a file at rest, but does not protect against malware, a compromised browser or device, a weak or exposed password, or someone using an already unlocked session. No software can promise absolute security.

## Run on Windows

Install Node.js, then double-click `Run-Nutron.cmd`. Open `http://127.0.0.1:8765` in a current browser. Keep the terminal window open while using the app. In a Chromium browser, use the browser’s install option to add it as an app.

## Use on mobile with GitHub Pages

GitHub Pages can serve the static app over HTTPS. Upload the Nutron app files to the repository root and publish from the `main` branch and `/(root)` in **Settings → Pages**. Open the Pages address on the phone and choose the browser’s **Add to Home Screen** option. GitHub Pages is publicly available, so upload only app files, never a `.nutron` vault. The app is designed to work offline after its first successful load. This prototype does not provide a native app-store package.

## Licenses

Nutron is licensed under the MIT License. See [LICENSE](LICENSE). QR decoding uses jsQR 1.4.0 under Apache License 2.0; see [jsQR-LICENSE](jsQR-LICENSE).
