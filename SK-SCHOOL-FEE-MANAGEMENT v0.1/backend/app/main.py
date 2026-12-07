from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .config import settings
from .database import Base, engine
from . import models
from .routers import auth, students, fees, payments, reports

app = FastAPI(title=settings.app_name, version="0.1.0", description="Backend API for SK International School Fee Manager")
app.add_middleware(CORSMiddleware, allow_origins=settings.allowed_origins, allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

@app.on_event("startup")
def startup():
    Base.metadata.create_all(bind=engine)

@app.get("/")
def root(): return {"message": "SK School Fee Manager API is running", "docs": "/docs"}

@app.get("/api/health")
def health(): return {"status": "ok"}

app.include_router(auth.router)
app.include_router(students.router)
app.include_router(fees.router)
app.include_router(payments.router)
app.include_router(reports.router)
