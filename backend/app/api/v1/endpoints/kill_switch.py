from fastapi import APIRouter
from app.services.kill_switch_service import kill_switch_service

router = APIRouter()

@router.get("/status")
def get_kill_switch_status():
    """Return current global circuit breaker status."""
    return kill_switch_service.get_status()

@router.post("/global")
def trigger_global_kill():
    """Trigger master emergency stop for all fleet agents"""
    return kill_switch_service.trigger_global_kill("Master Circuit Breaker Activated")

@router.post("/global/reset")
def reset_global_kill():
    """Clear global emergency stop and resume fleet governance."""
    return kill_switch_service.reset_global_kill("Master Circuit Breaker Cleared")
