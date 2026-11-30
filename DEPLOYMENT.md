# Deploy BillWise on Railway

Railway's Free plan is the no-card option for a short team demo. It includes a small monthly usage credit and one persistent volume. The service sleeps while idle, so the first visit after inactivity can take a little longer. If the free usage credit is exhausted, the service stops until the next billing cycle; Railway keeps the volume data. Read Railway's current [Free plan limits](https://docs.railway.com/pricing/free-plan) before deployment.

Do not upgrade to a paid plan unless you and Sahana choose to accept its charge. Railway's current plan details are on its [pricing page](https://railway.com/pricing).

Use demo data only. The workspace code is shared and does not provide individual accounts or roles. Do not put real customer, invoice, or financial records in the demo.

## Deploy from GitHub

1. Sign in to Railway and create a project from the public repository `pranav070808/BILLWISE`.
2. Select the `main` branch. Railway detects the repository's root `Dockerfile`, which builds the frontend and API together.
3. In the service settings, add a persistent volume mounted at `/var/data`. The Free plan currently allows one 0.5 GB volume.
4. Add service variables:
   - `BILLWISE_DATABASE_PATH=/var/data/billwise.db`
   - `BILLWISE_ACCESS_TOKEN` = a long, private code that you create and share with Sahana privately
   - `TESSERACT_CMD=/usr/bin/tesseract`
5. Add a public domain in the service's Networking settings. The Docker command listens on Railway's `PORT` value.
6. Deploy and wait until the service is healthy. Open its public URL and enter the shared access code.

The volume keeps the SQLite database across restarts and deploys. Keep only one service instance connected to the volume. This setup is for a hackathon demo, not production financial records.

## Optional AI wording

To enable optional AI wording for negotiation drafts, add `OPENAI_API_KEY` in Railway's service variables. The AI provider receives supplier/item names and quote evidence needed to write a draft. BillWise calculates the prices; messages are never sent automatically. Leave this variable unset to use the built-in draft wording.

## Live demo checks

Before recording, use demo data to:
1. Add two supplier quotes for one purchase request and compare normalized totals.
2. Save a purchase decision.
3. Verify an invoice with a deliberate difference and review the resulting finding.
4. Check supplier price history, the purchase timeline, simulator, negotiation draft, dashboard, and analytics.
5. Refresh the app and confirm the saved records remain. Have Sahana open the same URL and confirm she sees the same records.

Do not show the workspace code or any API keys in the demo video.