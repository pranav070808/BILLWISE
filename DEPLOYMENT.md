# Host BillWise for your team

The repository includes a Render Blueprint and Dockerfile for one shared web service. The service hosts the frontend and API together, protects API data with a shared access code, and stores the SQLite database on a persistent disk.

## Before deploying

The Blueprint requests a paid Starter web service and a 1 GB persistent disk. Render may charge for these resources. Review the current [Render pricing](https://render.com/pricing) before creating the service. This repository change does not create a service or start billing.

The access code is shared by the two teammates; it is not separate user accounts or role-based access. Use only hackathon/demo data. Do not put real customer or financial records on this demo service.

## Deploy from GitHub

1. In Render, create a new Blueprint and connect `pranav070808/BILLWISE`.
2. Select the `main` branch. Render reads the committed `render.yaml`.
3. When prompted for `BILLWISE_ACCESS_TOKEN`, enter a long, unique code and share it with Sahana through a private channel.
4. Review the service and disk plan and confirm deployment only if you accept the displayed cost.
5. When the deploy finishes, open the Render service URL. Both teammates use that same URL and access code.

The one hosted service uses `/var/data/billwise.db` on its persistent disk, so both teammates see the same records. Keep this service at one instance; the SQLite database is not designed for multiple server instances.

## Optional features

- Image OCR is installed in the Docker image. Text PDFs are parsed directly. Scanned PDFs still need manual entry.
- To enable AI wording, add `OPENAI_API_KEY` in the Render service's environment settings. The AI only writes draft wording; BillWise calculates all prices. The supplier and quote evidence in the draft are sent to the configured AI provider. Messages are never sent automatically.
- To disable the shared access code, remove `BILLWISE_ACCESS_TOKEN` only for a private/local setup. Do not expose a public service without access protection.

## Quick demo sequence

1. Add two supplier quotes for one purchase request and show normalized totals.
2. Compare the quotes and record the purchase decision.
3. Upload a text PDF or image invoice, review extracted hints, then verify it against that decision.
4. Open the leak detector and show the discrepancy evidence.
5. Show supplier price history, the quote comparison report and a what-if scenario.
6. Create a negotiation draft, point out whether optional AI wording is active, and show that no message was sent.
7. End at the dashboard and explain that the team's records are shared on the hosted service.

Record this walkthrough in the demo video. Do not include the private workspace access code or any API keys in the recording.
