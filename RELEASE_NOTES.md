# Nutron Release Notes

## Nutron v1.3.1

- Added repeatable recovery-information type/value pairs with an **Add recovery information** button. Existing single-pair vault entries still open.
- Cleared entry-specific custom and recovery fields when opening another entry, preventing fields from one account appearing in another.

## Nutron v1.2.9

- Sorted Authenticator entries alphabetically by issuer or website name, with account name as a tie-breaker. Search results keep the same order.

## Nutron v1.2.8

- Sorted vault item cards alphabetically by displayed entry name, case-insensitively; search results keep the same order.

## Nutron v1.2.7

- Added an optional second account-password field to entry forms, with its own show and copy controls. This is separate from the optional second-password encryption layer.

## Nutron v1.2.6

- Added an Authenticator search field that filters saved accounts by account name or issuer.
- Clarified in the Read Me that Nutron tries to retrieve website icons, supports manual icon upload when retrieval fails, and reuses manually selected icons for matching websites.

## Nutron v1.2.5

- Added direct-file autosave browser recommendations and clear status guidance to the in-app Read Me and README.
- Documented that Chrome and Edge are the recommended browsers, while Firefox, Safari/iOS, UC Browser, and Brave’s default configuration do not reliably provide writable file access.

## Nutron v1.2.4

- Removed encrypted IndexedDB autosave and recovery of vault entries from browser storage.
- Autosaves changes directly into the opened local `.nutron` file when the browser grants writable file access.
- Shows a clear save reminder for new vaults, remote vaults, and browsers without writable file access; use **Save file** to create or export the updated vault.
- Clarified that remote share links cannot write changes back to cloud providers without provider-specific authorization.

## Nutron v1.2.3

- Replaced the **Cloud & Box setup** button with an in-app **Read Me** guide.
- Added clear descriptions of local and remote vault behavior, autosave and cloud upload limits, Authenticator features, encryption, safe-use practices, and prototype limitations.

## Nutron v1.2.2

- Remembered manually selected site icons in the encrypted vault and reused them automatically for other entries on the same website, including additional Gmail accounts.
- Remote vault edits continue to autosave in the current browser. Updating the copy stored in a cloud provider still requires **Save file** and uploading the new file; automatic cloud write-back needs provider-specific sign-in and write access.

## Nutron v1.2.1

- Consolidated the combined release-note documents into this file and removed the duplicate documents from the package.

## Nutron v1.2.0

- Added encrypted browser autosave for local and remote vaults in browsers with IndexedDB.
- Restores the latest browser autosave when the same vault is reopened in that browser.
- Continues direct file autosave when the browser supports writable file access; use **Save file** to update remote cloud copies.

## Nutron v1.1.9

- Added a default browser-tab favicon and installed-app icon using only the N inside the shield.

## Nutron v1.1.8

- Added a bundled jsQR decoder fallback for camera scanning and QR image import when the browser does not support `BarcodeDetector`.
- Kept the native `BarcodeDetector` path where the browser supports QR codes.

## Nutron v1.1.7

- Removed the Worker address from the user-facing deployment guide. **Launch web vault** continues to use the built-in address automatically.

## Nutron v1.1.6

- Built the deployed Cloudflare Worker address into the app so **Launch web vault** no longer asks users to enter it.
- Removed the Worker address setting from the **Launch web vault** dialog.

## Nutron v1.1.5

- Added a Cloudflare Worker option so the GitHub Pages app can load public Google Drive, Box, and MediaFire share links without browser CORS access.
- Added a browser setting for the deployed Worker URL and a dashboard deployment guide.

## Nutron v1.1.4

- Added a local server download relay for public Google Drive, Box, and MediaFire share links, avoiding browser CORS blocks when Nutron is run locally.
- Added clearer errors for links that require sign-in, permissions, or resolve to a preview page instead of a vault download.

## Nutron v1.1.3

- Added an optional custom site icon image for each vault entry. The selected icon is stored inside the encrypted vault and displayed on the entry card.

## Nutron v1.1.2

- Automatically encrypts and saves entry and authenticator changes to a local vault opened or saved through a browser with writable file access.
- Keeps **Save file** available for remote vaults and browsers without writable file access.
