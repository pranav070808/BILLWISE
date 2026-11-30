# BillWise

BillWise combines procurement tracking and financial checks for small businesses. It has a React/Vite frontend, a FastAPI backend, and SQLite storage.

## Connected features

The frontend uses the backend for supplier quotations, normalized quote comparison, purchase decisions, invoice entry and verification, discrepancy findings, supplier price history, purchase timelines, simulations, negotiation drafts, dashboard activity, and analytics. Quote and invoice document uploads provide extraction suggestions that must be reviewed before saving.

Prices and discrepancy amounts are calculated by the backend. Optional AI wording helps draft negotiation text only; BillWise does not send messages to suppliers.

## Run locally on Windows

Use two PowerShell windows. In both, change to the folder containing `backend` and `package.json`.

### Start the backend

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
.\.venv\Scripts\python.exe -m uvicorn main:app --app-dir backend --reload
```

Keep that window open. The API documentation is at [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).

### Start the frontend

In a second PowerShell window, from the same project folder:

```powershell
npm ci
Copy-Item .env.example .env
npm run dev
```

Open the address printed by Vite, usually [http://localhost:5173](http://localhost:5173).

### Run the checks

```powershell
.\.venv\Scripts\python.exe -m pytest -q backend\test_api.py
npm run build
```

## Configuration

Copy `.env.example` to `.env`. Leave `VITE_API_URL` blank for a same-origin hosted app. For a local frontend and backend, the default API address is `http://127.0.0.1:8000`.

Set `BILLWISE_ACCESS_TOKEN` to require the shared workspace access code. Keep real API keys and access codes private; never commit `.env`. If `OPENAI_API_KEY` is configured, supplier names, item names and relevant quote evidence for a draft are sent to that configured provider for wording. Price calculations stay in BillWise.

## Honest boundaries

- The workspace access code is shared by the team. BillWise does not provide individual accounts, roles, or account recovery.
- Business preferences are saved in each browser and are not shared with the backend.
- Document extraction returns suggestions. Review the original document and confirm every field yourself; unreadable scanned documents need manual entry.
- Negotiation messages are drafts only. They are never sent automatically.
- The Railway guide targets its Free plan for a demo. That plan has limited monthly usage, sleeps when idle, and may stop the service when its credit runs out. See [Railway's current Free plan limits](https://docs.railway.com/pricing/free-plan). Use demo data only.

See [backend/README.md](backend/README.md), [backend/API_GUIDE.md](backend/API_GUIDE.md), and [DEPLOYMENT.md](DEPLOYMENT.md).
