import hmac
import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse

from database import init_database
from quotes import router as quotes_router
from decisions import router as decisions_router
from invoices import router as invoices_router
from leaks import router as leaks_router
from price_memory import router as price_memory_router
from timeline import router as timeline_router
from simulator import router as simulator_router
from negotiation import router as negotiation_router
from dashboard import router as dashboard_router
from analytics import router as analytics_router
from documents import router as documents_router


init_database()

app = FastAPI(
    title="BillWise API",
    description="Backend API for BillWise financial and procurement intelligence.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def protect_shared_workspace(request: Request, call_next):
    access_token = os.getenv("BILLWISE_ACCESS_TOKEN", "").strip()
    path = request.url.path
    public_paths = {"/api/health", "/api/access/status"}
    if access_token and path.startswith("/api/") and path not in public_paths:
        supplied = request.headers.get("Authorization", "")
        if not supplied.startswith("Bearer ") or not hmac.compare_digest(
            supplied[7:], access_token
        ):
            return JSONResponse(
                status_code=401,
                content={"detail": "Enter the BillWise workspace access code."},
            )
    return await call_next(request)


app.include_router(quotes_router)
app.include_router(decisions_router)
app.include_router(invoices_router)
app.include_router(leaks_router)
app.include_router(price_memory_router)
app.include_router(timeline_router)
app.include_router(simulator_router)
app.include_router(negotiation_router)
app.include_router(dashboard_router)
app.include_router(analytics_router)
app.include_router(documents_router)


DIST_DIRECTORY = Path(__file__).resolve().parent.parent / "dist"
INDEX_FILE = DIST_DIRECTORY / "index.html"


@app.get("/api/access/status")
def access_status():
    return {"required": bool(os.getenv("BILLWISE_ACCESS_TOKEN", "").strip())}


@app.get("/api/access/check")
def access_check():
    return {"authorized": True}


@app.get("/api/health")
def health_check():
    return {"status": "healthy", "service": "BillWise API"}


@app.get("/")
def root():
    if INDEX_FILE.is_file():
        return FileResponse(INDEX_FILE)
    return {"message": "BillWise backend is running", "docs": "/docs"}


@app.get("/{frontend_path:path}", include_in_schema=False)
def serve_frontend(frontend_path: str):
    if not INDEX_FILE.is_file():
        raise HTTPException(status_code=404, detail="Not found")
    requested = (DIST_DIRECTORY / frontend_path).resolve()
    try:
        requested.relative_to(DIST_DIRECTORY.resolve())
    except ValueError:
        raise HTTPException(status_code=404, detail="Not found")
    if requested.is_file():
        return FileResponse(requested)
    return FileResponse(INDEX_FILE)
