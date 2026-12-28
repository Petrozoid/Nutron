# Deploy the Nutron Cloudflare Worker

The Worker lets Nutron’s GitHub Pages app retrieve public Google Drive, Box, and MediaFire vault links without the browser’s cross-origin restriction. It does not sign in to a provider, store vaults, or sync edits back to the cloud.

## Deploy from the Cloudflare dashboard

1. Sign in to your Cloudflare account and open **Workers & Pages**.
2. Select **Create application**, then **Create Worker**. Give it a name such as `nutron-vault-relay` and deploy the starter Worker.
3. Open the new Worker’s code editor, replace the starter code with all the contents of `cloudflare-worker.js` from this package, then select **Deploy**.
4. Confirm the Worker deployed successfully in Cloudflare.
5. Publish the Nutron v1.1.7 app files to GitHub Pages. The Worker address is already configured internally, so people using the app only enter their provider’s share link.
6. Open Nutron, choose **Launch web vault**, and paste a public Google Drive, Box, or MediaFire share link into **Vault URL**.

Cloudflare may ask you to enable a `workers.dev` subdomain before showing the address. The Worker only accepts requests from the Nutron GitHub Pages site and local Nutron at `127.0.0.1:8765` or `localhost:8765`.

Links that require signing in or restricted access cannot be fetched. After editing a remote vault, use **Save file** and upload the new encrypted file to your provider; the Worker does not sync changes back.
