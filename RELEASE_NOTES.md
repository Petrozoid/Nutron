# Nutron v1.1.0–v1.1.1 Release Notes

## Nutron v1.1.0

- Removed Category and Subcategory from vault entries.
- Website link is required. If Entry Title is blank, Nutron fills it with the website hostname.
- Nutron detects a logo from the account website and saves the downloaded icon in the encrypted vault when the browser allows it.
- Removed Passkey notes or backup text and Recovery Email.
- Added multiple email addresses with an **Add another email** option.
- Added multiple recovery information items. Each item can be a Recovery code, Recovery key, Passphrase, Backup code, or Backup key.
- Existing email and recovery code data are carried forward when the entry is edited.

## Nutron v1.1.1

- Changed the visible **Emails** label to **Email**. No other app changes were made in this version.

## Logo note

Logo downloads depend on the browser and favicon service allowing the image to be fetched. When a logo cannot be embedded, Nutron keeps the favicon URL for display.

## Nutron v1.1.2

- Automatically encrypts and saves entry and authenticator changes to a local vault opened or saved through a browser with writable file access.
- Keeps **Save file** available for remote vaults and browsers without writable file access.

## Nutron v1.1.3

- Added an optional custom site icon image for each vault entry. The selected icon is stored inside the encrypted vault and displayed on the entry card.

## Nutron v1.1.4

- Added a local server download relay for public Google Drive, Box, and MediaFire share links, avoiding browser CORS blocks when Nutron is run locally.
- Added clearer errors for links that require sign-in, permissions, or resolve to a preview page instead of a vault download.
