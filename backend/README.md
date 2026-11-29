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

The frontend development server at `http://localhost:5173` is allowed by the API's CORS settings.

## Document extraction

The API accepts PDF, PNG and JPG files at `POST /api/documents/extract`. Text PDFs are parsed with pypdf. Images use Tesseract OCR, which must be installed separately on Windows; an installer is available from [UB Mannheim Tesseract](https://github.com/UB-Mannheim/tesseract/wiki). If it is not on PATH, copy `.env.example` to `.env` and set `TESSERACT_CMD` to the full path to `tesseract.exe`. Scanned PDFs and unreadable images return a clear manual-entry fallback. Extracted files and text are not saved. Suggestions always need human review.

## Optional AI wording

Copy the root `.env.example` to `.env` and set `OPENAI_API_KEY` to enable AI-assisted wording in the negotiation copilot. You can set `OPENAI_MODEL` and `OPENAI_BASE_URL` for an OpenAI-compatible endpoint. Without a key, the evidence-based deterministic draft works as before. If configured, supplier/item names and quote evidence used in a draft are sent to that provider for wording only. BillWise calculates prices locally and never sends a supplier message. Never commit `.env` or share its API key.
