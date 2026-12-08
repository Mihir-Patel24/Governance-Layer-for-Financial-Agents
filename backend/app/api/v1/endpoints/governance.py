from typing import List, Optional, Literal
from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field
from app.schemas.action import ActionRequest, ActionResponse
from app.services.governance_orchestrator import governance_orchestrator
from app.services.hitl_service import hitl_service

router = APIRouter()


class HITLDecisionRequest(BaseModel):
    decision: Literal["APPROVE", "REJECT"]
    reviewer: str = Field("operator", description="Human reviewer identifier")
    notes: str = Field("", description="Optional review notes")


@router.post("/evaluate", response_model=ActionResponse, status_code=status.HTTP_200_OK)
def evaluate_action(req: ActionRequest):
    """
    Unified Inline Governance Endpoint:
    Integrates Person 1 Policy Engine with Person 2 Spend Caps, Circuit Breaker, & Audit Ledger.
    """
    return governance_orchestrator.evaluate_action_request(req)


@router.post("/evaluate-batch", response_model=List[ActionResponse], status_code=status.HTTP_200_OK)
def evaluate_batch(requests: List[ActionRequest]):
    """Evaluate multiple agent action requests in a single batch."""
    return [governance_orchestrator.evaluate_action_request(r) for r in requests]


@router.get("/hitl/pending")
def list_hitl_queue(status_filter: Optional[str] = "PENDING"):
    """List HITL-flagged transactions (filter: PENDING, APPROVED, REJECTED, or ALL)."""
    filt = None if (status_filter and status_filter.upper() == "ALL") else status_filter
    items = hitl_service.list_items(status_filter=filt)
    return {"count": len(items), "items": items}


@router.post("/hitl/{request_id}/decision")
def decide_hitl_item(request_id: str, body: HITLDecisionRequest):
    """Approve or Reject a pending HITL-flagged transaction."""
    result = governance_orchestrator.resolve_hitl_decision(
        request_id=request_id,
        decision=body.decision,
        reviewer=body.reviewer,
        notes=body.notes,
    )
    if not result:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Pending HITL request '{request_id}' not found or already resolved.",
        )
    return result
