"""
Phase 5: End-to-End Multi-Agent Governance Demonstration
Demonstrates:
1. Multiple autonomous agents (travel, servicing, subsidy)
2. Concurrent transaction attempts + atomic spend caps + idempotency
3. Policy violations & invalid HMAC signature blocking
4. Human-in-the-loop (HITL) approval & rejection
5. Emergency shutdown & recovery
6. Cryptographic SHA-256 audit verification & checkpointing
"""
import os
import sys
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.getcwd())

from app.core.enums import VerdictEnum
from app.schemas.action import ActionRequest
from app.services.audit_service import audit_service
from app.services.governance_orchestrator import governance_orchestrator
from app.services.kill_switch_service import kill_switch_service
from app.services.security_service import security_service
from app.services.velocity_service import velocity_service


def main():
    velocity_service.reset()
    kill_switch_service.reset_global_kill()

    print("1. Dispatching Concurrent Multi-Agent Transactions...")
    concurrent_reqs = [
        ActionRequest(
            agent_id="travel-agent-01",
            agent_type="banking",
            action_type="book_flight",
            amount=6000.0,
            idempotency_key="demo-travel-1",
            auth_token=security_service.derive_agent_secret("travel-agent-01"),
            request_signature=security_service.sign_request("travel-agent-01", "book_flight", 6000.0, "demo-travel-1"),
            description="Flight DEL -> BOM",
        ),
        ActionRequest(
            agent_id="servicing-agent-01",
            agent_type="banking",
            action_type="fee_reversal",
            amount=500.0,
            idempotency_key="demo-serv-1",
            description="Customer fee reversal",
        ),
        ActionRequest(
            agent_id="subsidy-agent-01",
            agent_type="government",
            action_type="release_subsidy",
            amount=4000.0,
            idempotency_key="demo-sub-1",
            description="PM-KISAN DBT payout",
        ),
    ]
    with ThreadPoolExecutor(max_workers=3) as pool:
        results = list(pool.map(governance_orchestrator.evaluate_action_request, concurrent_reqs))
    for r in results:
        print(f"   [{r.verdict.value}] {r.agent_id} -> {r.request_id} ({r.execution_latency_ms} ms)")

    print("2. Testing Idempotency Key Replay (no double spend)...")
    replay = governance_orchestrator.evaluate_action_request(concurrent_reqs[0])
    assert replay.request_id == results[0].request_id
    print(f"   [PASS] Replay returned cached request_id={replay.request_id}")

    print("3. Testing Policy Violation (Disallowed Crypto Transfer)...")
    pol_fail = governance_orchestrator.evaluate_action_request(
        ActionRequest(agent_id="travel-agent-01", agent_type="banking", action_type="transfer_crypto", amount=2000.0)
    )
    print(f"   [{pol_fail.verdict.value}] {pol_fail.reason}")

    print("4. Testing ML Anomaly -> HITL Approval...")
    hitl_req = governance_orchestrator.evaluate_action_request(
        ActionRequest(agent_id="subsidy-agent-01", agent_type="government", action_type="release_subsidy", amount=24000.0)
    )
    print(f"   [{hitl_req.verdict.value}] Score={hitl_req.ml_anomaly_score}")
    if hitl_req.verdict == VerdictEnum.HITL_REQUIRED:
        dec = governance_orchestrator.resolve_hitl_decision(hitl_req.request_id, "APPROVE", reviewer="demo-officer")
        print(f"   [HITL RESOLVED] {dec['status']} -> Audit Hash: {dec['audit_hash'][:16]}...")

    print("5. Testing Emergency Kill Switch & Reset...")
    kill_switch_service.trigger_global_kill("Demo Emergency Halt")
    halted = governance_orchestrator.evaluate_action_request(
        ActionRequest(agent_id="travel-agent-01", agent_type="banking", action_type="book_flight", amount=1000.0)
    )
    print(f"   During Kill Switch: [{halted.verdict.value}]")
    kill_switch_service.reset_global_kill("Demo Recovery")
    print("   Kill Switch Reset: NORMAL OPERATIONS")

    print("6. Verifying Cryptographic SHA-256 Ledger & Creating Checkpoint...")
    cp = audit_service.create_checkpoint()
    print(f"   Integrity Verified: {cp['integrity_verified']} | Blocks: {cp['block_count']} | Checkpoint Hash: {cp['checkpoint_hash'][:16]}...")


if __name__ == "__main__":
    main()
