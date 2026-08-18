from fastapi import APIRouter, HTTPException
from typing import List, Dict, Any, Optional
import time
import random

from cdc_engine import (
    Pipeline, 
    PIPELINES_DB, 
    CDCEvent, 
    get_recent_events, 
    tick_pipeline_metrics,
    generate_mock_event,
    EVENT_BUFFER
)

router = APIRouter(prefix="/api/pipelines", tags=["Pipelines"])

@router.get("", response_model=List[Pipeline])
def list_pipelines():
    """List all active CDC pipelines."""
    # Update metrics for active pipelines
    for p_id in PIPELINES_DB:
        tick_pipeline_metrics(p_id)
    return list(PIPELINES_DB.values())

@router.post("", response_model=Pipeline)
def create_pipeline(pipeline: Pipeline):
    """Create a new CDC replication pipeline."""
    pipeline.created_at = time.strftime("%Y-%m-%d %H:%M:%S")
    PIPELINES_DB[pipeline.id] = pipeline
    return pipeline

@router.get("/{pipeline_id}", response_model=Pipeline)
def get_pipeline(pipeline_id: str):
    """Fetch details of a single pipeline."""
    if pipeline_id not in PIPELINES_DB:
        raise HTTPException(status_code=404, detail="Pipeline not found")
    return tick_pipeline_metrics(pipeline_id)

@router.post("/{pipeline_id}/start")
def start_pipeline(pipeline_id: str):
    """Start CDC streaming for pipeline."""
    if pipeline_id not in PIPELINES_DB:
        raise HTTPException(status_code=404, detail="Pipeline not found")
    pipe = PIPELINES_DB[pipeline_id]
    pipe.status = "RUNNING"
    pipe.events_per_sec = 35.0
    pipe.lag_ms = 12.0
    return {"message": "Pipeline started successfully", "pipeline": pipe}

@router.post("/{pipeline_id}/stop")
def stop_pipeline(pipeline_id: str):
    """Pause CDC streaming for pipeline."""
    if pipeline_id not in PIPELINES_DB:
        raise HTTPException(status_code=404, detail="Pipeline not found")
    pipe = PIPELINES_DB[pipeline_id]
    pipe.status = "PAUSED"
    pipe.events_per_sec = 0.0
    pipe.lag_ms = 0.0
    return {"message": "Pipeline paused", "pipeline": pipe}

@router.get("/{pipeline_id}/events", response_model=List[CDCEvent])
def fetch_cdc_events(pipeline_id: str, limit: int = 25):
    """Fetch real-time streaming CDC change log events."""
    if pipeline_id not in PIPELINES_DB:
        # Fallback to default pipeline if requested ID doesn't exist
        pipeline_id = "pipe_01"
    
    # Tick metrics to simulate real-time traffic
    tick_pipeline_metrics(pipeline_id)
    return get_recent_events(pipeline_id, limit=limit)

@router.post("/{pipeline_id}/trigger-event")
def trigger_manual_event(pipeline_id: str, table_name: Optional[str] = "users", operation: Optional[str] = None):
    """Manually trigger a CDC change event for live interactive testing."""
    evt = generate_mock_event(pipeline_id, table_name or "users", op_type=operation)
    EVENT_BUFFER.insert(0, evt)
    
    if pipeline_id in PIPELINES_DB:
        PIPELINES_DB[pipeline_id].total_events += 1
        
    return {"message": "CDC Change Event triggered successfully", "event": evt}

@router.get("/{pipeline_id}/stats")
def get_pipeline_stats(pipeline_id: str):
    """Fetch aggregated CDC pipeline performance metrics."""
    if pipeline_id not in PIPELINES_DB:
        pipeline_id = "pipe_01"
    pipe = tick_pipeline_metrics(pipeline_id)
    return {
        "pipeline_id": pipe.id,
        "name": pipe.name,
        "status": pipe.status,
        "total_events_synced": pipe.total_events,
        "throughput_eps": pipe.events_per_sec,
        "avg_replication_lag_ms": pipe.lag_ms,
        "replication_slot": "cdc_accel_slot_01",
        "wal_lsn_head": f"0/{random.randint(10,99):X}{random.randint(100000,999999):X}",
        "bytes_streamed_mb": round(pipe.total_events * 0.0024, 2)
    }
