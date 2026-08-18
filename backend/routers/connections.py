from fastapi import APIRouter, HTTPException
from typing import List, Dict, Any

from database import (
    ConnectionConfig, 
    CONNECTIONS_DB, 
    test_pg_connection, 
    get_pg_tables, 
    get_table_schema, 
    get_table_preview,
    check_cdc_capability
)

router = APIRouter(prefix="/api/connections", tags=["Connections"])

@router.get("", response_model=List[ConnectionConfig])
def list_connections():
    """List all saved PostgreSQL source & sink connections."""
    return list(CONNECTIONS_DB.values())

@router.post("/test")
def test_connection(config: ConnectionConfig):
    """Test connection credentials & inspect PostgreSQL version/WAL capability."""
    result = test_pg_connection(config)
    return result

@router.post("", response_model=ConnectionConfig)
def save_connection(config: ConnectionConfig):
    """Save or update PostgreSQL connection configuration."""
    CONNECTIONS_DB[config.id] = config
    return config

@router.get("/{conn_id}/tables")
def get_tables(conn_id: str):
    """Fetch tables available for CDC replication in PostgreSQL."""
    if conn_id not in CONNECTIONS_DB:
        # Default to demo_pg if not registered
        conn_id = "demo_pg"
    tables = get_pg_tables(conn_id)
    return {"connection_id": conn_id, "tables": tables}

@router.get("/{conn_id}/tables/{table_name}/schema")
def get_schema(conn_id: str, table_name: str):
    """Fetch detailed column definitions and primary key attributes."""
    if conn_id not in CONNECTIONS_DB:
        conn_id = "demo_pg"
    return get_table_schema(conn_id, table_name)

@router.get("/{conn_id}/tables/{table_name}/preview")
def get_preview(conn_id: str, table_name: str):
    """Fetch sample rows from PostgreSQL table."""
    if conn_id not in CONNECTIONS_DB:
        conn_id = "demo_pg"
    rows = get_table_preview(conn_id, table_name)
    return {"table_name": table_name, "rows": rows}

@router.get("/{conn_id}/cdc-status")
def get_cdc_status(conn_id: str):
    """Check logical replication and WAL parameters for CDC readiness."""
    if conn_id not in CONNECTIONS_DB:
        conn_id = "demo_pg"
    return check_cdc_capability(conn_id)
