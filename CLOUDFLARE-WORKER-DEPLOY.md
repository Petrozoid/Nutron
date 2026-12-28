# Deploy the Nutron Cloudflare Worker

The Worker lets Nutron’s GitHub Pages app retrieve public Google Drive, Box, and MediaFire vault links without the browser’s cross-origin restriction. It does not sign in to a provider, store vaults, or sync edits back to the cloud.

## Deploy from the Cloudflare dashboard

1. Sign in to your Cloudflare account and open **Workers & Pages**.
2. Select **Create application**, then **Create Worker**. Give it a name such as `nutron-vault-relay` and deploy the starter Worker.
3. Open the new Worker’s code editor, replace the starter code with all the contents of `cloudflare-worker.js` from this package, then select **Deploy**.
4. Open the Worker’s `workers.dev` address. It will look like `https://nutron-vault-relay.<your-subdomain>.workers.dev`. Copy that base URL.
5. Open Nutron at `https://petrozoid.github.io/Nutron/`, choose **Launch web vault**, and paste the Worker base URL into **Cloudflare Worker URL**. Nutron saves that setting in the current browser.
6. Paste a public Google Drive, Box, or MediaFire share link into **Vault URL** and launch it.

Cloudflare may ask you to enable a `workers.dev` subdomain before showing the address. The Worker only accepts requests from the Nutron GitHub Pages site and local Nutron at `127.0.0.1:8765` or `localhost:8765`.

Links that require signing in or restricted access cannot be fetched. After editing a remote vault, use **Save file** and upload the new encrypted file to your provider; the Worker does not sync changes back.
