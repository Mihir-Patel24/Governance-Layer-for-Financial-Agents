import threading
from typing import Tuple, Dict
from app.schemas.action import ActionRequest
from app.schemas.agent import AgentPolicyConfig

class SpendCapService:
    """Person 2 Deliverable: Atomic Multi-Window Rolling Spend Limit Tracker"""
    def __init__(self):
        self.daily_spend_ledger: Dict[str, float] = {}
        self.monthly_spend_ledger: Dict[str, float] = {}
        self._lock = threading.Lock()

    def check_and_reserve(self, req: ActionRequest, agent: AgentPolicyConfig) -> Tuple[bool, str, float]:
        with self._lock:
            current_daily = self.daily_spend_ledger.get(req.agent_id, 0.0)
            current_monthly = self.monthly_spend_ledger.get(req.agent_id, 0.0)
            projected_daily = current_daily + req.amount
            projected_monthly = current_monthly + req.amount

            if projected_daily > agent.daily_spend_cap:
                return False, (
                    f"Daily spend cap breached! Attempted total ₹{projected_daily:,.2f} "
                    f"exceeds limit of ₹{agent.daily_spend_cap:,.2f} "
                    f"(Current spend today: ₹{current_daily:,.2f})."
                ), current_daily

            if projected_monthly > agent.monthly_spend_cap:
                return False, (
                    f"Monthly spend cap breached! Attempted total ₹{projected_monthly:,.2f} "
                    f"exceeds limit of ₹{agent.monthly_spend_cap:,.2f}."
                ), current_daily

            # Atomically reserve spend amount
            self.daily_spend_ledger[req.agent_id] = projected_daily
            self.monthly_spend_ledger[req.agent_id] = projected_monthly
            agent.current_daily_spend = projected_daily
            return True, f"Spend cap check passed. New daily total: ₹{projected_daily:,.2f}.", projected_daily

    def release(self, agent_id: str, amount: float, agent: AgentPolicyConfig = None) -> float:
        """Atomically release previously reserved spend (e.g. when a HITL-flagged transaction is rejected)."""
        with self._lock:
            current_daily = self.daily_spend_ledger.get(agent_id, 0.0)
            current_monthly = self.monthly_spend_ledger.get(agent_id, 0.0)
            new_daily = max(0.0, current_daily - amount)
            new_monthly = max(0.0, current_monthly - amount)
            self.daily_spend_ledger[agent_id] = new_daily
            self.monthly_spend_ledger[agent_id] = new_monthly
            if agent is not None:
                agent.current_daily_spend = new_daily
            return new_daily

    def get_current_daily_spend(self, agent_id: str) -> float:
        with self._lock:
            return self.daily_spend_ledger.get(agent_id, 0.0)

spend_cap_service = SpendCapService()
