from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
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
load_dotenv()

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


@app.get("/")
def root():
    return {
        "message": "BillWise backend is running",
        "docs": "/docs",
    }


@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "service": "BillWise API",
    }
