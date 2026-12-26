# Nutron Vault

Nutron is a local-first password vault prototype for Windows and mobile. It stores account details, recovery information, links, images, and custom fields in an encrypted vault file you control. You can open the file from your device or cloud storage, and add an extra password layer to individual items. The installable web app stores entries in a portable `.nutron` file. It has no account, backend, or automatic cloud sync. Earlier StillKey `.stillkey` vault files remain readable. The app header uses the supplied transparent futuristic shield logo over a black-and-purple theme.

Nutron is licensed under the MIT License. See [LICENSE](LICENSE).

## Run on Windows

Install Node.js, then double-click `Run-Nutron.cmd`. Open `http://127.0.0.1:8765` in a current browser. Keep the terminal window open while using the app. In a Chromium browser, use the browser’s install option to add it as an app.

## Use on mobile with GitHub Pages and Box

GitHub Pages can serve the static app over HTTPS. Create a GitHub repository, then upload these app files to the repository root: `index.html`, `app.js`, `styles.css`, `extras.css`, `manifest.webmanifest`, `sw.js`, and `nutron-logo.png`. In the repository’s **Settings → Pages**, publish from the `main` branch and `/(root)`. Open the Pages address GitHub provides on your phone and choose the browser’s **Add to Home Screen** option.

GitHub Pages sites are publicly available. Upload the Nutron app files only; never upload your `.nutron` vault to the repository. Keep the encrypted vault file in Box. In Nutron, choose **Launch local vault** to select a vault through your phone’s file picker. You can also choose **Launch web vault** and provide a direct HTTPS download URL from a host that allows browser CORS access. Box preview/share pages may not be direct downloads and can require Box API integration. After editing, tap **Save file**, then upload the downloaded updated file to Box. Box shared links provide access to files and folders; they do not run the Nutron web app. This prototype does not have direct Box API integration or automatic cloud sync.

The app is designed to work offline after its first successful load. This prototype does not provide a native app-store package.

## Entry fields

Entries support an optional title, category (Banks, Online Accounts, Email, Cloud, Home, Link in Bio, Subcriptions), subcategory, account name, username, password, email, recovery email, phone, passkey notes or backup text, website link, recovery codes, notes, image attachments, and user-defined additional fields. Email and Online Accounts show the requested provider suggestions. Category and subcategory are free-text fields, so you can type your own values. Email, recovery email, phone, and website links can be opened from the entry card. Passwords have a copy button. Each item can also be protected with a separate password.

When online, Nutron tries a custom logo URL first, then the saved website’s `/favicon.ico`, then a known provider’s `/favicon.ico`. Generic categories use built-in symbols. A provider favicon request contacts that provider’s website, so it can see the request. The icon is display-only and is not embedded in the vault.

The passkey field stores text or a reminder. Normal device passkeys are private credentials held by an authenticator and usually cannot be exported or used by this app.

## Authenticator

The Authenticator creates standard TOTP codes from a Base32 secret or an `otpauth://totp` URI. It supports add, edit, delete, copy, six- or eight-digit codes, SHA-1/SHA-256/SHA-512, and configurable periods from 10 to 300 seconds. Secrets are stored inside the encrypted vault. QR scanning and gallery image import use the browser’s built-in `BarcodeDetector`; browsers without that API can still add accounts manually or paste an `otpauth://totp` URI.

## Vault use

Create a vault using a long password, add entries, then press **Save file**. To work with it on another device, open the saved vault file there, make changes, and save the updated file. Use the same cloud-synced file only on one device at a time to avoid conflicting copies. Keep a separate backup. The app does not overwrite the source file automatically.

The vault file is encrypted with AES-256-GCM. A password is converted to an encryption key using PBKDF2-HMAC-SHA-256 (310,000 iterations) and a random salt. Items with the extra password option get a separate AES-256-GCM encryption layer and separate salt. Images and custom fields are stored inside the encrypted vault. A protected item’s title is visible after the outer vault is unlocked; its other fields and image need the second password.

## Limits

This is a prototype, not an audited password manager. The app cannot recover lost passwords. Anyone with access to an unlocked device or a compromised browser may be able to read vault contents. Use a unique strong vault password, lock the app when finished, and keep the vault file backed up. A cloud provider still sees the encrypted file and its size and update times.
