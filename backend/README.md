\# BillWise Backend



FastAPI backend for BillWise procurement and financial intelligence.



\## Setup on Windows



Run these commands from the project root:



```powershell

cd "C:\\Users\\prana\\Documents\\Codex\\BILLWISE-main"

python -m venv .venv

.\\.venv\\Scripts\\python.exe -m pip install -r backend\\requirements.txt

```



\## Start the API



From the project root:



```powershell

.\\.venv\\Scripts\\python.exe -m uvicorn main:app --app-dir backend --reload

```



Open http://127.0.0.1:8000/docs in your browser.



\## Run backend tests



From the project root:



```powershell

.\\.venv\\Scripts\\python.exe -m pytest -q backend\\test\_api.py

```



The SQLite database is created in `backend\\billwise.db`. Tests use separate temporary databases.


