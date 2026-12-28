# Nutron Combined Release Notes

## Updates from v1.1.2 through v1.1.4

### Nutron v1.1.2 — Automatic vault saving

- Entry and authenticator changes are encrypted and saved automatically to a local vault opened or saved through a browser with writable file access, such as current Chrome and Edge.
- New vaults need an initial **Save file** to choose a destination. Other browsers and remote vaults can still use **Save file** to download an updated copy.

### Nutron v1.1.3 — Custom site icons

- Added an optional custom icon image for each vault entry.
- Custom icons are stored inside the encrypted vault and displayed on the entry card. They can be removed to return to the detected favicon.

### Nutron v1.1.4 — Cloud share link loading

- When Nutron runs locally, **Launch web vault** can fetch public Google Drive, Box, and MediaFire share links through Nutron’s local server, avoiding browser CORS blocks.
- Links that require account sign-in or restricted permissions cannot be fetched this way.
- Changes to a remote vault do not sync back automatically. Use **Save file** and upload the updated vault to the provider.
