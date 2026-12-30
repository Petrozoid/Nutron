# Nutron Vault

Nutron is a local-first password vault prototype for Windows and mobile. It stores account details, recovery information, links, images, custom fields, and remembered site icons in a portable encrypted `.nutron` file. Nutron has no account service and does not provide automatic cloud synchronization.

## Features

- Save usernames, passwords, multiple email addresses, phone numbers, website links, recovery codes or keys, passphrases, notes, images, and custom fields.
- Manually add a site icon when a website icon cannot be detected. Nutron remembers it in the encrypted vault and reuses it for entries on the same website, including additional Gmail accounts.
- Add an optional second password layer to individual entries. Their titles remain visible after the main vault is unlocked.
- Use the built-in Authenticator to create rotating TOTP codes from a Base32 secret, an `otpauth://totp` URI, a camera-scanned QR code, or a QR image. It supports six- or eight-digit codes, SHA-1/SHA-256/SHA-512, and configurable periods from 10 to 300 seconds.
- Copy passwords and open saved email addresses, phone numbers, and website links from entry cards.

## Local vaults

Choose **Launch local vault** to open a vault file from the device. Nutron autosaves an encrypted browser copy in IndexedDB. This can restore edits when the same vault is reopened in the same browser. In browsers with writable file access, Nutron also saves changes directly to the opened local file. In other browsers, use **Save file** to download the updated vault.

On Windows, run Nutron locally with `Run-Nutron.cmd`, then open `http://127.0.0.1:8765`; no internet connection is needed. On mobile, Nutron can work offline after the web app has loaded successfully once and been cached by the browser. Choose **Launch local vault** and select the vault file from the device. The mobile file picker and offline behavior vary by browser, so keep a separate backup. **Launch web vault** needs a connection to fetch a vault from a cloud link.

## Remote and cloud vaults

Choose **Launch web vault** to fetch a public HTTPS share or download link from a supported provider. Links that require sign-in, are private, or lead to a preview page instead of the vault download may not work. Nutron autosaves edits as an encrypted copy in the current browser, but that does not write changes back to Google Drive, Box, MediaFire, or another cloud provider. Use **Save file**, then upload the downloaded updated file to the provider. Use one device at a time for the same cloud file to reduce conflicting copies, and keep a separate backup.

## Authenticator

Authenticator secrets are stored inside the encrypted vault, and codes are calculated on the device. QR scan needs camera permission and a browser/device that grants access. The bundled QR decoder supports browsers without native QR detection. Keep setup keys and recovery codes private: anyone who obtains an authenticator secret can generate its codes. Nutron cannot recover a lost vault password or authenticator secret.

## Security and privacy

The vault uses AES-256-GCM encryption. Nutron derives an encryption key from the vault password with PBKDF2-HMAC-SHA-256 using 310,000 iterations and a random salt. An item protected with a second password has a separate AES-256-GCM encryption layer and salt. Browser autosave is encrypted before it is stored in IndexedDB. While the vault is unlocked, its contents are decrypted in the browser so the app can display and edit them.

Use a long, unique vault password on a trusted, updated device and browser. Do not share the password. Lock the vault when finished, keep an encrypted backup in a place you control, and never upload a `.nutron` vault to a public website repository. A cloud provider can still see the encrypted file, its size, and when it changes. Icon lookups can contact the website that supplies the icon.

Nutron is a prototype and has not had an independent security audit. Encryption helps protect a file at rest, but does not protect against malware, a compromised browser or device, a weak or exposed password, or someone using an already unlocked session. No software can promise absolute security.

## Run on Windows

Install Node.js, then double-click `Run-Nutron.cmd`. Open `http://127.0.0.1:8765` in a current browser. Keep the terminal window open while using the app. In a Chromium browser, use the browser’s install option to add it as an app.

## Use on mobile with GitHub Pages

GitHub Pages can serve the static app over HTTPS. Upload the Nutron app files to the repository root and publish from the `main` branch and `/(root)` in **Settings → Pages**. Open the Pages address on the phone and choose the browser’s **Add to Home Screen** option. GitHub Pages is publicly available, so upload only app files, never a `.nutron` vault. The app is designed to work offline after its first successful load. This prototype does not provide a native app-store package.

## Licenses

Nutron is licensed under the MIT License. See [LICENSE](LICENSE). QR decoding uses jsQR 1.4.0 under Apache License 2.0; see [jsQR-LICENSE](jsQR-LICENSE).
