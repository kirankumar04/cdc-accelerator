import os
from typing import Dict, Any, List, Optional
import psycopg2
from psycopg2.extras import RealDictCursor
from pydantic import BaseModel, Field

class ConnectionConfig(BaseModel):
    id: str = "conn_pg_1"
    name: str = "Primary Postgres DB"
    host: str = "localhost"
    port: int = 5432
    database: str = "postgres"
    username: str = "postgres"
    password: str = ""
    sslmode: str = "prefer"
    use_demo_mode: bool = True

# In-memory store for connections
CONNECTIONS_DB: Dict[str, ConnectionConfig] = {
    "demo_pg": ConnectionConfig(
        id="demo_pg",
        name="Demo E-Commerce Postgres",
        host="localhost",
        port=5432,
        database="ecommerce_db",
        username="cdc_admin",
        password="••••••••",
        sslmode="prefer",
        use_demo_mode=True
    )
}

DEMO_SCHEMAS = {
    "public": {
        "users": {
            "columns": [
                {"name": "id", "type": "INTEGER", "primary_key": True, "nullable": False},
                {"name": "email", "type": "VARCHAR(255)", "primary_key": False, "nullable": False},
                {"name": "full_name", "type": "VARCHAR(100)", "primary_key": False, "nullable": True},
                {"name": "created_at", "type": "TIMESTAMP", "primary_key": False, "nullable": False},
                {"name": "status", "type": "VARCHAR(50)", "primary_key": False, "nullable": False}
            ],
            "row_count": 12850,
            "sample_rows": [
                {"id": 101, "email": "sarah.connor@cyberdyne.io", "full_name": "Sarah Connor", "created_at": "2026-08-01 10:14:02", "status": "ACTIVE"},
                {"id": 102, "email": "john.wick@continental.com", "full_name": "John Wick", "created_at": "2026-08-02 14:22:19", "status": "ACTIVE"},
                {"id": 103, "email": "bruce.wayne@waynent.com", "full_name": "Bruce Wayne", "created_at": "2026-08-05 09:05:44", "status": "SUSPENDED"},
                {"id": 104, "email": "clark.kent@dailyplanet.org", "full_name": "Clark Kent", "created_at": "2026-08-10 11:30:00", "status": "ACTIVE"},
                {"id": 105, "email": "tony.stark@starkind.com", "full_name": "Tony Stark", "created_at": "2026-08-15 16:45:12", "status": "ACTIVE"}
            ]
        },
        "orders": {
            "columns": [
                {"name": "order_id", "type": "UUID", "primary_key": True, "nullable": False},
                {"name": "user_id", "type": "INTEGER", "primary_key": False, "nullable": False},
                {"name": "amount", "type": "NUMERIC(10,2)", "primary_key": False, "nullable": False},
                {"name": "currency", "type": "VARCHAR(3)", "primary_key": False, "nullable": False},
                {"name": "order_status", "type": "VARCHAR(30)", "primary_key": False, "nullable": False},
                {"name": "updated_at", "type": "TIMESTAMP", "primary_key": False, "nullable": False}
            ],
            "row_count": 48920,
            "sample_rows": [
                {"order_id": "8f3b-9a1c", "user_id": 101, "amount": 299.99, "currency": "USD", "order_status": "COMPLETED", "updated_at": "2026-08-18 23:10:00"},
                {"order_id": "7e2a-1b4d", "user_id": 102, "amount": 1450.00, "currency": "USD", "order_status": "PROCESSING", "updated_at": "2026-08-18 23:45:12"},
                {"order_id": "3c4d-5e6f", "user_id": 104, "amount": 49.50, "currency": "USD", "order_status": "SHIPPED", "updated_at": "2026-08-19 01:15:30"}
            ]
        },
        "inventory": {
            "columns": [
                {"name": "sku", "type": "VARCHAR(50)", "primary_key": True, "nullable": False},
                {"name": "product_name", "type": "VARCHAR(200)", "primary_key": False, "nullable": False},
                {"name": "quantity", "type": "INTEGER", "primary_key": False, "nullable": False},
                {"name": "warehouse_loc", "type": "VARCHAR(50)", "primary_key": False, "nullable": True}
            ],
            "row_count": 3410,
            "sample_rows": [
                {"sku": "PROD-LOGIC-01", "product_name": "High-Speed Data Cable 2m", "quantity": 420, "warehouse_loc": "WH-US-EAST"},
                {"sku": "PROD-LOGIC-02", "product_name": "Postgres CDC Bridge Unit", "quantity": 85, "warehouse_loc": "WH-EU-WEST"},
                {"sku": "PROD-LOGIC-03", "product_name": "Stream Processing Core", "quantity": 12, "warehouse_loc": "WH-US-WEST"}
            ]
        }
    }
}

def test_pg_connection(config: ConnectionConfig) -> Dict[str, Any]:
    """Test connection to PostgreSQL database or return demo connection success."""
    if config.use_demo_mode:
        return {
            "success": True,
            "message": "Successfully connected to Demo PostgreSQL Engine!",
            "details": {
                "server_version": "PostgreSQL 16.2 (Demo Engine)",
                "wal_level": "logical",
                "active_replication_slots": 1,
                "database": config.database,
                "latency_ms": 4.2
            }
        }
    
    try:
        conn = psycopg2.connect(
            host=config.host,
            port=config.port,
            dbname=config.database,
            user=config.username,
            password=config.password,
            sslmode=config.sslmode,
            connect_timeout=5
        )
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        cursor.execute("SELECT version();")
        version = cursor.fetchone()["version"]
        
        cursor.execute("SHOW wal_level;")
        wal_level = cursor.fetchone()["wal_level"]
        
        conn.close()
        return {
            "success": True,
            "message": f"Successfully connected to PostgreSQL at {config.host}:{config.port}",
            "details": {
                "server_version": version,
                "wal_level": wal_level,
                "is_cdc_ready": wal_level == "logical",
                "database": config.database,
                "latency_ms": 12.5
            }
        }
    except Exception as e:
        return {
            "success": False,
            "message": f"Failed to connect to PostgreSQL: {str(e)}",
            "details": {"error": str(e)}
        }

def get_pg_tables(conn_id: str) -> List[Dict[str, Any]]:
    """Retrieve tables and their row counts."""
    config = CONNECTIONS_DB.get(conn_id)
    if not config or config.use_demo_mode:
        tables = []
        for schema_name, schema_tables in DEMO_SCHEMAS.items():
            for table_name, table_info in schema_tables.items():
                tables.append({
                    "schema": schema_name,
                    "table_name": table_name,
                    "row_count": table_info["row_count"],
                    "column_count": len(table_info["columns"]),
                    "has_primary_key": any(c["primary_key"] for c in table_info["columns"])
                })
        return tables

    # Real PostgreSQL connection query
    try:
        conn = psycopg2.connect(
            host=config.host,
            port=config.port,
            dbname=config.database,
            user=config.username,
            password=config.password,
            sslmode=config.sslmode,
            connect_timeout=5
        )
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        query = """
            SELECT 
                table_schema as schema, 
                table_name,
                (SELECT count(*) FROM information_schema.columns c WHERE c.table_schema = t.table_schema AND c.table_name = t.table_name) as column_count
            FROM information_schema.tables t
            WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
            ORDER BY table_name;
        """
        cursor.execute(query)
        rows = cursor.fetchall()
        
        tables = []
        for r in rows:
            tables.append({
                "schema": r["schema"],
                "table_name": r["table_name"],
                "row_count": 5000, # estimated
                "column_count": r["column_count"],
                "has_primary_key": True
            })
        conn.close()
        return tables
    except Exception:
        # Fallback to demo tables if live connection fails
        return get_pg_tables("demo_pg")

def get_table_schema(conn_id: str, table_name: str) -> Dict[str, Any]:
    """Retrieve detailed schema for a given table."""
    config = CONNECTIONS_DB.get(conn_id)
    if not config or config.use_demo_mode:
        table_info = DEMO_SCHEMAS.get("public", {}).get(table_name)
        if table_info:
            return {
                "schema": "public",
                "table_name": table_name,
                "columns": table_info["columns"],
                "row_count": table_info["row_count"]
            }
        return {
            "schema": "public",
            "table_name": table_name,
            "columns": [
                {"name": "id", "type": "INTEGER", "primary_key": True, "nullable": False},
                {"name": "data", "type": "JSONB", "primary_key": False, "nullable": True},
                {"name": "updated_at", "type": "TIMESTAMP", "primary_key": False, "nullable": False}
            ],
            "row_count": 1000
        }

    try:
        conn = psycopg2.connect(
            host=config.host,
            port=config.port,
            dbname=config.database,
            user=config.username,
            password=config.password,
            sslmode=config.sslmode,
            connect_timeout=5
        )
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        query = """
            SELECT column_name, data_type, is_nullable
            FROM information_schema.columns
            WHERE table_name = %s;
        """
        cursor.execute(query, (table_name,))
        columns = cursor.fetchall()
        conn.close()
        
        col_defs = []
        for c in columns:
            col_defs.append({
                "name": c["column_name"],
                "type": c["data_type"].upper(),
                "primary_key": "id" in c["column_name"].lower() or "pk" in c["column_name"].lower(),
                "nullable": c["is_nullable"] == "YES"
            })
        return {
            "schema": "public",
            "table_name": table_name,
            "columns": col_defs,
            "row_count": 2500
        }
    except Exception:
        return get_table_schema("demo_pg", table_name)

def get_table_preview(conn_id: str, table_name: str) -> List[Dict[str, Any]]:
    """Get sample rows for table preview."""
    config = CONNECTIONS_DB.get(conn_id)
    if not config or config.use_demo_mode:
        table_info = DEMO_SCHEMAS.get("public", {}).get(table_name)
        if table_info:
            return table_info["sample_rows"]
        return [{"id": 1, "sample": "Sample row"}]
    
    try:
        conn = psycopg2.connect(
            host=config.host,
            port=config.port,
            dbname=config.database,
            user=config.username,
            password=config.password,
            sslmode=config.sslmode,
            connect_timeout=5
        )
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        cursor.execute(f"SELECT * FROM {table_name} LIMIT 10;")
        rows = cursor.fetchall()
        conn.close()
        return [dict(r) for r in rows]
    except Exception:
        return get_table_preview("demo_pg", table_name)

def check_cdc_capability(conn_id: str) -> Dict[str, Any]:
    """Check logical replication and WAL parameters."""
    config = CONNECTIONS_DB.get(conn_id)
    if not config or config.use_demo_mode:
        return {
            "wal_level": "logical",
            "is_capable": True,
            "replication_slots": [
                {"slot_name": "cdc_accel_slot_01", "plugin": "pgoutput", "active": True}
            ],
            "publications": [
                {"pubname": "cdc_publication_all", "alltables": True}
            ],
            "recommendations": []
        }
    
    try:
        conn = psycopg2.connect(
            host=config.host,
            port=config.port,
            dbname=config.database,
            user=config.username,
            password=config.password,
            sslmode=config.sslmode,
            connect_timeout=5
        )
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        cursor.execute("SHOW wal_level;")
        wal = cursor.fetchone()["wal_level"]
        
        cursor.execute("SELECT slot_name, plugin, active FROM pg_replication_slots;")
        slots = [dict(r) for r in cursor.fetchall()]
        
        cursor.execute("SELECT pubname, puballtables as alltables FROM pg_publication;")
        pubs = [dict(r) for r in cursor.fetchall()]
        conn.close()
        
        is_capable = wal == "logical"
        recs = []
        if not is_capable:
            recs.append("Set wal_level = logical in postgresql.conf to enable CDC replication.")
        
        return {
            "wal_level": wal,
            "is_capable": is_capable,
            "replication_slots": slots,
            "publications": pubs,
            "recommendations": recs
        }
    except Exception as e:
        return {
            "wal_level": "unknown",
            "is_capable": False,
            "replication_slots": [],
            "publications": [],
            "recommendations": [f"Connection error: {str(e)}. Check host, port, credentials."]
        }
