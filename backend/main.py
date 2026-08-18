import os
import sys

# Ensure backend directory is in python path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routers.connections import router as connections_router
from routers.pipelines import router as pipelines_router

app = FastAPI(
    title="CDC Accelerator API",
    description="High-performance PostgreSQL Change Data Capture Engine API",
    version="1.0.0"
)

# Enable CORS for Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Allow all origins for dev environment
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(connections_router)
app.include_router(pipelines_router)

@app.get("/")
def root():
    return {
        "status": "online",
        "service": "CDC Accelerator Engine",
        "docs": "/docs",
        "version": "1.0.0"
    }

@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "database_connector": "PostgreSQL (psycopg2/asyncpg)",
        "cdc_mode": "WAL Logical Decoding",
        "active_connections": 1
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
