from typing import List
from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel
from app.core.enums import AgentStatusEnum
from app.schemas.agent import AgentPolicyConfig
from app.services.policy_engine import policy_engine
from app.services.spend_cap_service import spend_cap_service

router = APIRouter()


class AgentStatusUpdateRequest(BaseModel):
    status: AgentStatusEnum


class BulkAgentStatusRequest(BaseModel):
    agent_ids: List[str]
    status: AgentStatusEnum


@router.get("/")
def list_agents():
    """List registered agent profiles with current daily spend."""
    agents = policy_engine.list_agents()
    for ag in agents:
        ag.current_daily_spend = spend_cap_service.get_current_daily_spend(ag.agent_id)
    return agents


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register_agent(config: AgentPolicyConfig):
    """Dynamically register a new agent policy profile (e.g. Government Subsidy Agent)"""
    policy_engine.register_agent(config)
    return {"message": f"Agent '{config.agent_id}' registered successfully.", "config": config}


@router.patch("/{agent_id}/status")
def update_agent_status(agent_id: str, body: AgentStatusUpdateRequest):
    """Persistently update an agent's status (ACTIVE, PAUSED, TERMINATED)."""
    updated = policy_engine.update_agent_status(agent_id, body.status)
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Agent '{agent_id}' not found.",
        )
    return {"message": f"Agent '{agent_id}' status updated to {body.status.value}.", "agent": updated}


@router.post("/bulk-status")
def bulk_update_agent_status(body: BulkAgentStatusRequest):
    """Persistently update status for multiple agents at once."""
    updated = policy_engine.bulk_update_status(body.agent_ids, body.status)
    return {"updated_count": len(updated), "status": body.status.value, "agents": updated}
