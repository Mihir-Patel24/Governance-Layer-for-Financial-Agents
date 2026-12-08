import uuid
import time
import threading
from datetime import datetime
from typing import Dict
from app.schemas.action import ActionRequest, ActionResponse
from app.core.enums import VerdictEnum
from app.services.policy_engine import policy_engine
from app.services.spend_cap_service import spend_cap_service
from app.services.kill_switch_service import kill_switch_service
from app.services.audit_service import audit_service
from app.services.anomaly_service import anomaly_service
from app.services.llm_explainer_service import llm_explainer_service
from app.services.velocity_service import velocity_service
from app.services.hitl_service import hitl_service
from app.services.security_service import security_service

class GovernanceOrchestrator:
    """
    Unified Governance Engine Orchestrator
    Interlocks Person 1 Policy Engine with Person 2 Spend Caps & Audit Ledger with Person 3 ML Anomaly & LLM Explainer.
    """
    def __init__(self):
        self._idempotency_cache: Dict[str, ActionResponse] = {}
        self._idem_lock = threading.Lock()

    def evaluate_action_request(self, req: ActionRequest) -> ActionResponse:
        # Phase 3: Idempotency Key Deduplication (prevents duplicate spend reservations)
        if req.idempotency_key:
            cache_key = f"{req.agent_id}:{req.idempotency_key}"
            with self._idem_lock:
                cached = self._idempotency_cache.get(cache_key)
                if cached is not None:
                    return cached

        start_time = time.perf_counter()
        request_id = f"req-{uuid.uuid4().hex[:8]}"
        timestamp = datetime.now().isoformat()

        # Phase 3: Agent Authentication & Request-Bound HMAC Authorization
        auth_ok, auth_reason = security_service.verify_request_auth(req)
        if not auth_ok:
            block_hash = audit_service.log_event(request_id, req, VerdictEnum.BLOCK, auth_reason, 0.0, timestamp)
            llm_exp = llm_explainer_service.generate_explanation(req, VerdictEnum.BLOCK, auth_reason, 0.0)
            elapsed_ms = (time.perf_counter() - start_time) * 1000.0
            resp = ActionResponse(
                request_id=request_id, agent_id=req.agent_id, verdict=VerdictEnum.BLOCK,
                policy_passed=False, spend_cap_passed=False, ml_anomaly_score=0.0, is_anomaly=False,
                reason=auth_reason, llm_explanation=llm_exp, audit_hash=block_hash, timestamp=timestamp,
                execution_latency_ms=round(elapsed_ms, 3)
            )
            if req.idempotency_key:
                with self._idem_lock:
                    self._idempotency_cache[f"{req.agent_id}:{req.idempotency_key}"] = resp
            return resp

        # Step 0: Check Global Fleet Kill Switch (Person 2)
        if kill_switch_service.is_global_killed():
            reason = "GLOBAL_KILL_ACTIVE: All fleet actions suspended by emergency circuit breaker."
            block_hash = audit_service.log_event(request_id, req, VerdictEnum.BLOCK, reason, 0.0, timestamp)
            llm_exp = llm_explainer_service.generate_explanation(req, VerdictEnum.BLOCK, reason, 0.0)
            elapsed_ms = (time.perf_counter() - start_time) * 1000.0

            return ActionResponse(
                request_id=request_id, agent_id=req.agent_id, verdict=VerdictEnum.BLOCK,
                policy_passed=False, spend_cap_passed=False, ml_anomaly_score=0.0, is_anomaly=False,
                reason=reason, llm_explanation=llm_exp, audit_hash=block_hash, timestamp=timestamp, execution_latency_ms=round(elapsed_ms, 3)
            )

        # Step 1: Person 1 Policy Engine Check (Whitelists, Limits, Window, Fail-Closed)
        policy_passed, policy_reason = policy_engine.evaluate_policy(req)

        if not policy_passed:
            block_hash = audit_service.log_event(request_id, req, VerdictEnum.BLOCK, policy_reason, 0.0, timestamp)
            llm_exp = llm_explainer_service.generate_explanation(req, VerdictEnum.BLOCK, policy_reason, 0.0)
            elapsed_ms = (time.perf_counter() - start_time) * 1000.0

            return ActionResponse(
                request_id=request_id, agent_id=req.agent_id, verdict=VerdictEnum.BLOCK,
                policy_passed=False, spend_cap_passed=True, ml_anomaly_score=0.0, is_anomaly=False,
                reason=policy_reason, llm_explanation=llm_exp, audit_hash=block_hash, timestamp=timestamp, execution_latency_ms=round(elapsed_ms, 3)
            )

        # Step 2: Person 2 Multi-Window Spend Cap Check
        agent = policy_engine.get_agent(req.agent_id)
        spend_passed, spend_reason, _ = spend_cap_service.check_and_reserve(req, agent)

        if not spend_passed:
            block_hash = audit_service.log_event(request_id, req, VerdictEnum.BLOCK, spend_reason, 0.0, timestamp)
            llm_exp = llm_explainer_service.generate_explanation(req, VerdictEnum.BLOCK, spend_reason, 0.0)
            elapsed_ms = (time.perf_counter() - start_time) * 1000.0

            return ActionResponse(
                request_id=request_id, agent_id=req.agent_id, verdict=VerdictEnum.BLOCK,
                policy_passed=True, spend_cap_passed=False, ml_anomaly_score=0.0, is_anomaly=False,
                reason=spend_reason, llm_explanation=llm_exp, audit_hash=block_hash, timestamp=timestamp, execution_latency_ms=round(elapsed_ms, 3)
            )

        # Step 3: Person 3 Isolation Forest ML Anomaly Detection Check (with real sliding-window velocity)
        limit = agent.single_tx_limit if agent else 15000.0
        current_hour = datetime.now().hour
        current_velocity = velocity_service.record_and_get_velocity(req.agent_id, window_seconds=60)
        ml_anomaly_score, is_anomaly = anomaly_service.predict_anomaly(
            amount=req.amount, hour=current_hour, velocity=current_velocity, limit=limit, action_type=req.action_type
        )

        if is_anomaly:
            verdict = VerdictEnum.HITL_REQUIRED
            final_reason = (
                f"⚠️ ML Anomaly Flagged! Anomaly score {ml_anomaly_score:.2f} exceeds safety threshold (>0.70) "
                f"[60s velocity: {current_velocity}]. Human verification required."
            )
        else:
            verdict = VerdictEnum.ALLOW
            final_reason = f"{policy_reason} {spend_reason}"

        # Step 4: Person 3 LLM Plain-English Explanation Generation
        llm_exp = llm_explainer_service.generate_explanation(req, verdict, final_reason, ml_anomaly_score)

        # Step 5: Person 2 SHA-256 Hash-Chained Audit Logging
        block_hash = audit_service.log_event(request_id, req, verdict, final_reason, ml_anomaly_score, timestamp)

        if is_anomaly:
            hitl_service.enqueue(request_id, req, ml_anomaly_score, final_reason, timestamp, block_hash)

        elapsed_ms = (time.perf_counter() - start_time) * 1000.0

        resp = ActionResponse(
            request_id=request_id,
            agent_id=req.agent_id,
            verdict=verdict,
            policy_passed=True,
            spend_cap_passed=True,
            ml_anomaly_score=ml_anomaly_score,
            is_anomaly=is_anomaly,
            reason=final_reason,
            llm_explanation=llm_exp,
            audit_hash=block_hash,
            timestamp=timestamp,
            execution_latency_ms=round(elapsed_ms, 3)
        )
        if req.idempotency_key:
            with self._idem_lock:
                self._idempotency_cache[f"{req.agent_id}:{req.idempotency_key}"] = resp
        return resp

    def resolve_hitl_decision(self, request_id: str, decision: str, reviewer: str = "operator", notes: str = ""):
        """Resolve a pending HITL-flagged transaction and record human verdict in the SHA-256 ledger."""
        resolved = hitl_service.resolve(request_id, decision, reviewer=reviewer, notes=notes)
        if not resolved:
            return None

        req = resolved["request_payload"]
        is_approved = resolved["status"] == "APPROVED"
        verdict = VerdictEnum.ALLOW if is_approved else VerdictEnum.BLOCK

        if not is_approved:
            agent = policy_engine.get_agent(req.agent_id)
            spend_cap_service.release(req.agent_id, req.amount, agent)

        reason = (
            f"HITL {resolved['status']} by {reviewer}"
            + (f": {notes}" if notes else "")
        )
        ts = datetime.now().isoformat()
        resolution_hash = audit_service.log_event(
            f"{request_id}-hitl", req, verdict, reason, resolved["ml_anomaly_score"], ts
        )
        return {
            "request_id": request_id,
            "status": resolved["status"],
            "verdict": verdict.value,
            "reviewer": reviewer,
            "notes": notes,
            "audit_hash": resolution_hash,
            "resolved_at": resolved["resolved_at"],
        }

governance_orchestrator = GovernanceOrchestrator()
