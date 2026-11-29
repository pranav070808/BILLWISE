# BillWise Backend

FastAPI backend for BillWise procurement and financial intelligence. Data is stored in a local SQLite database at `backend/billwise.db`.

## Setup on Windows

Run these commands from the repository root (the folder containing `backend` and `package.json`):

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

## Start the API

From the repository root:

```powershell
.\.venv\Scripts\python.exe -m uvicorn main:app --app-dir backend --reload
```

Open [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs) to explore the API.

## Run tests

From the repository root:

```powershell
.\.venv\Scripts\python.exe -m pytest -q backend\test_api.py
```

Tests use isolated temporary databases and do not overwrite the local BillWise database.

## Notes

The frontend development server at `http://localhost:5173` is allowed by the API's CORS settings. Uploaded quotation and invoice files are not processed by the backend; enter invoice fields manually.
