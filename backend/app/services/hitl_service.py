import threading
from datetime import datetime
from typing import Dict, List, Optional, Any
from app.schemas.action import ActionRequest


class HITLService:
    """
    Human-In-The-Loop (HITL) Queue & Resolution Manager.
    Stores ML-flagged transactions awaiting operator approval/rejection.
    """

    def __init__(self):
        self._items: Dict[str, Dict[str, Any]] = {}
        self._lock = threading.Lock()

    def enqueue(
        self,
        request_id: str,
        req: ActionRequest,
        ml_score: float,
        reason: str,
        timestamp: str,
        audit_hash: str,
    ) -> Dict[str, Any]:
        item = {
            "request_id": request_id,
            "agent_id": req.agent_id,
            "agent_type": req.agent_type,
            "action_type": req.action_type,
            "amount": req.amount,
            "currency": req.currency,
            "description": req.description or "",
            "ml_anomaly_score": ml_score,
            "reason": reason,
            "audit_hash": audit_hash,
            "status": "PENDING",
            "created_at": timestamp,
            "resolved_at": None,
            "reviewer": None,
            "notes": None,
            "request_payload": req,
        }
        with self._lock:
            self._items[request_id] = item
        return self._public_view(item)

    def _public_view(self, item: Dict[str, Any]) -> Dict[str, Any]:
        return {k: v for k, v in item.items() if k != "request_payload"}

    def get_item(self, request_id: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            return self._items.get(request_id)

    def list_items(self, status_filter: Optional[str] = None) -> List[Dict[str, Any]]:
        with self._lock:
            items = list(self._items.values())
        if status_filter:
            items = [i for i in items if i["status"] == status_filter.upper()]
        return [self._public_view(i) for i in reversed(items)]

    def resolve(
        self,
        request_id: str,
        decision: str,
        reviewer: str = "operator",
        notes: str = "",
    ) -> Optional[Dict[str, Any]]:
        with self._lock:
            item = self._items.get(request_id)
            if not item or item["status"] != "PENDING":
                return None
            item["status"] = "APPROVED" if decision.upper() == "APPROVE" else "REJECTED"
            item["resolved_at"] = datetime.now().isoformat()
            item["reviewer"] = reviewer
            item["notes"] = notes
            return dict(item)


hitl_service = HITLService()
