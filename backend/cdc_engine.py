import time
import random

from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field

class Pipeline(BaseModel):
    id: str
    name: str
    source_connection_id: str
    source_tables: List[str]
    sink_type: str = "PostgreSQL Target / Data Lake"
    sink_config: Dict[str, Any] = Field(default_factory=dict)
    sync_mode: str = "CDC_FULL_LOAD_LOGICAL" # CDC_FULL_LOAD_LOGICAL or INCREMENTAL
    status: str = "RUNNING" # RUNNING, PAUSED, ERROR
    total_events: int = 45890
    events_per_sec: float = 34.5
    lag_ms: float = 18.2
    created_at: str = "2026-08-19 01:00:00"

class CDCEvent(BaseModel):
    id: str
    pipeline_id: str
    lsn: str
    timestamp: str
    operation: str # INSERT, UPDATE, DELETE
    schema_name: str
    table_name: str
    before_payload: Optional[Dict[str, Any]] = None
    after_payload: Optional[Dict[str, Any]] = None

# Global store for active pipelines
PIPELINES_DB: Dict[str, Pipeline] = {
    "pipe_01": Pipeline(
        id="pipe_01",
        name="Users & Orders Realtime CDC Sync",
        source_connection_id="demo_pg",
        source_tables=["public.users", "public.orders"],
        sink_type="Target Postgres Sink",
        sync_mode="CDC_FULL_LOAD_LOGICAL",
        status="RUNNING",
        total_events=128450,
        events_per_sec=42.8,
        lag_ms=14.5
    ),
    "pipe_02": Pipeline(
        id="pipe_02",
        name="Inventory Real-time Stream",
        source_connection_id="demo_pg",
        source_tables=["public.inventory"],
        sink_type="ClickHouse Analytics Sink",
        sync_mode="INCREMENTAL",
        status="PAUSED",
        total_events=8410,
        events_per_sec=0.0,
        lag_ms=0.0
    )
}

# Buffer for recently generated CDC events
EVENT_BUFFER: List[CDCEvent] = []

def generate_mock_event(pipeline_id: str, table_name: str = "users", op_type: Optional[str] = None) -> CDCEvent:
    """Generate a realistic PostgreSQL CDC event (INSERT/UPDATE/DELETE)."""
    ops = ["INSERT", "UPDATE", "UPDATE", "INSERT", "DELETE"]
    op = op_type or random.choice(ops)
    
    current_time = time.strftime("%Y-%m-%d %H:%M:%S")
    lsn_hi = random.randint(16, 99)
    lsn_lo = random.randint(100000, 999999)
    lsn = f"0/{lsn_hi:X}{lsn_lo:X}"
    
    user_id = random.randint(100, 999)
    event_id = f"evt_{random.randint(100000, 999999)}"
    
    if table_name in ["users", "public.users"]:
        if op == "INSERT":
            before = None
            after = {"id": user_id, "email": f"user_{user_id}@example.com", "full_name": f"User {user_id}", "created_at": current_time, "status": "ACTIVE"}
        elif op == "UPDATE":
            before = {"id": user_id, "email": f"user_{user_id}@example.com", "full_name": f"User {user_id}", "status": "PENDING"}
            after = {"id": user_id, "email": f"user_{user_id}@example.com", "full_name": f"User {user_id}", "status": "VERIFIED"}
        else: # DELETE
            before = {"id": user_id, "email": f"user_{user_id}@example.com", "status": "DELETED"}
            after = None
    elif table_name in ["orders", "public.orders"]:
        order_id = f"ord_{random.randint(1000, 9999)}"
        amount = round(random.uniform(15.0, 999.0), 2)
        if op == "INSERT":
            before = None
            after = {"order_id": order_id, "user_id": user_id, "amount": amount, "currency": "USD", "order_status": "CREATED"}
        elif op == "UPDATE":
            before = {"order_id": order_id, "user_id": user_id, "amount": amount, "order_status": "CREATED"}
            after = {"order_id": order_id, "user_id": user_id, "amount": amount, "order_status": "COMPLETED"}
        else:
            before = {"order_id": order_id, "user_id": user_id, "amount": amount, "order_status": "CANCELLED"}
            after = None
    else:
        sku = f"SKU-{random.randint(100, 999)}"
        qty = random.randint(1, 500)
        before = {"sku": sku, "quantity": qty}
        after = {"sku": sku, "quantity": qty + random.randint(-10, 20)}
    
    evt = CDCEvent(
        id=event_id,
        pipeline_id=pipeline_id,
        lsn=lsn,
        timestamp=current_time,
        operation=op,
        schema_name="public",
        table_name=table_name.replace("public.", ""),
        before_payload=before,
        after_payload=after
    )
    return evt

def get_recent_events(pipeline_id: str, limit: int = 20) -> List[CDCEvent]:
    """Retrieve or dynamically synthesize recent CDC events for streaming feed."""
    pipe = PIPELINES_DB.get(pipeline_id)
    if not pipe:
        return []
    
    events = [e for e in EVENT_BUFFER if e.pipeline_id == pipeline_id]
    
    # Fill buffer with realistic events if empty or sparse
    tables = pipe.source_tables or ["users", "orders"]
    while len(events) < limit:
        tbl = random.choice(tables)
        evt = generate_mock_event(pipeline_id, tbl)
        EVENT_BUFFER.insert(0, evt)
        events.append(evt)
    
    # Keep buffer capped
    if len(EVENT_BUFFER) > 100:
        del EVENT_BUFFER[100:]
        
    return events[:limit]

def tick_pipeline_metrics(pipeline_id: str) -> Pipeline:
    """Update throughput and metrics for active pipelines."""
    pipe = PIPELINES_DB.get(pipeline_id)
    if not pipe:
        raise ValueError("Pipeline not found")
        
    if pipe.status == "RUNNING":
        pipe.events_per_sec = round(random.uniform(25.0, 65.0), 1)
        pipe.lag_ms = round(random.uniform(8.0, 24.0), 1)
        pipe.total_events += random.randint(3, 12)
        
        # Add a new live CDC change event to buffer
        tbl = random.choice(pipe.source_tables) if pipe.source_tables else "public.users"
        new_evt = generate_mock_event(pipeline_id, tbl)
        EVENT_BUFFER.insert(0, new_evt)
    else:
        pipe.events_per_sec = 0.0
        pipe.lag_ms = 0.0
        
    return pipe
