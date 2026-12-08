import os
import time
from datetime import datetime
from typing import Tuple, Dict, Optional, List
from sqlalchemy import text
from app.schemas.action import ActionRequest
from app.schemas.agent import AgentPolicyConfig
from app.core.enums import AgentStatusEnum
from app.core.database import Base, SessionLocal, engine
from app.models.agent import AgentModel

# Try loading environment variables from .env file
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

DEFAULT_TIMEOUT_MS = float(os.getenv("MAX_POLICY_TIMEOUT_MS", "20.0"))

class DynamicPolicyEngine:
    """
    Person 1 Core Deliverable:
    100% Dynamic, Fail-Closed Policy Engine.
    Evaluates ActionRequests against dynamic AgentPolicyConfigs without hardcoded rules.
    """
    def __init__(self):
        # Dynamic policy registry (In-memory cache + PostgreSQL/SQLite persistence)
        self.agents: Dict[str, AgentPolicyConfig] = {}
        self._ensure_tables()
        self._load_persisted_agents()
        self._initialize_default_agents()

    def _ensure_tables(self):
        try:
            Base.metadata.create_all(bind=engine)
            # Lightweight schema migration for older SQLite/Postgres agents tables
            with engine.begin() as conn:
                for col_sql in (
                    "ALTER TABLE agents ADD COLUMN allowed_start_hour FLOAT DEFAULT 0.0",
                    "ALTER TABLE agents ADD COLUMN allowed_end_hour FLOAT DEFAULT 24.0",
                ):
                    try:
                        conn.execute(text(col_sql))
                    except Exception:
                        pass
        except Exception:
            pass

    def _load_persisted_agents(self):
        """Load persisted agent configs & PAUSE/TERMINATE states from database on startup."""
        try:
            db = SessionLocal()
            try:
                rows = db.query(AgentModel).all()
                for row in rows:
                    try:
                        status_enum = AgentStatusEnum(row.status)
                    except ValueError:
                        status_enum = AgentStatusEnum.ACTIVE
                    self.agents[row.agent_id] = AgentPolicyConfig(
                        agent_id=row.agent_id,
                        agent_name=row.agent_name,
                        agent_type=row.agent_type,
                        status=status_enum,
                        single_tx_limit=float(row.single_tx_limit),
                        daily_spend_cap=float(row.daily_spend_cap),
                        monthly_spend_cap=float(row.monthly_spend_cap),
                        allowed_actions=row.allowed_actions,
                        allowed_start_hour=int(row.allowed_start_hour),
                        allowed_end_hour=int(row.allowed_end_hour),
                    )
            finally:
                db.close()
        except Exception:
            pass

    def _persist_agent(self, config: AgentPolicyConfig):
        """Upsert agent configuration & status to database."""
        try:
            db = SessionLocal()
            try:
                existing = db.query(AgentModel).filter(AgentModel.agent_id == config.agent_id).first()
                if existing:
                    existing.agent_name = config.agent_name
                    existing.agent_type = config.agent_type
                    existing.status = config.status.value
                    existing.single_tx_limit = config.single_tx_limit
                    existing.daily_spend_cap = config.daily_spend_cap
                    existing.monthly_spend_cap = config.monthly_spend_cap
                    existing.allowed_actions = config.allowed_actions
                    existing.allowed_start_hour = float(config.allowed_start_hour)
                    existing.allowed_end_hour = float(config.allowed_end_hour)
                else:
                    row = AgentModel(
                        agent_id=config.agent_id,
                        agent_name=config.agent_name,
                        agent_type=config.agent_type,
                        status=config.status.value,
                        single_tx_limit=config.single_tx_limit,
                        daily_spend_cap=config.daily_spend_cap,
                        monthly_spend_cap=config.monthly_spend_cap,
                        allowed_actions_json="[]",
                        allowed_start_hour=float(config.allowed_start_hour),
                        allowed_end_hour=float(config.allowed_end_hour),
                    )
                    row.allowed_actions = config.allowed_actions
                    db.add(row)
                db.commit()
            finally:
                db.close()
        except Exception:
            pass

    def _initialize_default_agents(self):
        """Seed initial multi-domain agent configurations dynamically"""
        defaults = [
            AgentPolicyConfig(
                agent_id="travel-agent-01",
                agent_name="Corporate Travel Booking Assistant",
                agent_type="banking",
                status=AgentStatusEnum.ACTIVE,
                single_tx_limit=15000.0,
                daily_spend_cap=50000.0,
                monthly_spend_cap=500000.0,
                allowed_actions=["book_flight", "book_hotel", "cancel_booking"],
                allowed_start_hour=0,
                allowed_end_hour=24
            ),
            AgentPolicyConfig(
                agent_id="servicing-agent-01",
                agent_name="Customer Support Concierge",
                agent_type="banking",
                status=AgentStatusEnum.ACTIVE,
                single_tx_limit=1000.0,
                daily_spend_cap=5000.0,
                monthly_spend_cap=50000.0,
                allowed_actions=["fee_reversal", "issue_credit", "update_address"],
                allowed_start_hour=8,
                allowed_end_hour=20
            ),
            AgentPolicyConfig(
                agent_id="subsidy-agent-01",
                agent_name="Government Direct Subsidy Disbursement Agent",
                agent_type="government",
                status=AgentStatusEnum.ACTIVE,
                single_tx_limit=25000.0,
                daily_spend_cap=50000.0,
                monthly_spend_cap=1000000.0,
                allowed_actions=["release_subsidy", "flag_discrepancy", "verify_beneficiary"],
                allowed_start_hour=0,
                allowed_end_hour=24
            ),
            AgentPolicyConfig(
                agent_id="treasury-agent-01",
                agent_name="Treasury & Vendor Settlement Agent",
                agent_type="banking",
                status=AgentStatusEnum.ACTIVE,
                single_tx_limit=50000.0,
                daily_spend_cap=200000.0,
                monthly_spend_cap=2000000.0,
                allowed_actions=["pay_vendor", "rebalance_pool", "wire_transfer"],
                allowed_start_hour=0,
                allowed_end_hour=24
            ),
            AgentPolicyConfig(
                agent_id="payroll-agent-01",
                agent_name="Payroll & Contractor Payout Agent",
                agent_type="enterprise",
                status=AgentStatusEnum.ACTIVE,
                single_tx_limit=30000.0,
                daily_spend_cap=150000.0,
                monthly_spend_cap=1500000.0,
                allowed_actions=["disburse_salary", "contractor_payout", "tax_withhold"],
                allowed_start_hour=0,
                allowed_end_hour=24
            ),
            AgentPolicyConfig(
                agent_id="loan-agent-01",
                agent_name="Micro-Loan Underwriting & Disbursal Agent",
                agent_type="banking",
                status=AgentStatusEnum.ACTIVE,
                single_tx_limit=20000.0,
                daily_spend_cap=100000.0,
                monthly_spend_cap=1000000.0,
                allowed_actions=["approve_microloan", "disburse_loan", "credit_check"],
                allowed_start_hour=0,
                allowed_end_hour=24
            ),
            AgentPolicyConfig(
                agent_id="claims-agent-01",
                agent_name="Health Insurance Claims Settlement Agent",
                agent_type="healthcare",
                status=AgentStatusEnum.ACTIVE,
                single_tx_limit=35000.0,
                daily_spend_cap=120000.0,
                monthly_spend_cap=1200000.0,
                allowed_actions=["approve_claim", "reimburse_hospital", "flag_fraud"],
                allowed_start_hour=0,
                allowed_end_hour=24
            ),
            AgentPolicyConfig(
                agent_id="procurement-agent-01",
                agent_name="Cloud & SaaS Procurement Agent",
                agent_type="enterprise",
                status=AgentStatusEnum.ACTIVE,
                single_tx_limit=18000.0,
                daily_spend_cap=75000.0,
                monthly_spend_cap=600000.0,
                allowed_actions=["renew_subscription", "issue_po", "pay_invoice"],
                allowed_start_hour=0,
                allowed_end_hour=24
            )
        ]
        for cfg in defaults:
            if cfg.agent_id not in self.agents:
                self.agents[cfg.agent_id] = cfg
                self._persist_agent(cfg)

    def register_agent(self, config: AgentPolicyConfig):
        """Dynamically add or update an agent policy config at runtime and persist to DB."""
        self.agents[config.agent_id] = config
        self._persist_agent(config)

    def update_agent_status(self, agent_id: str, new_status: AgentStatusEnum) -> Optional[AgentPolicyConfig]:
        """Persistently update an agent's status (ACTIVE / PAUSED / TERMINATED)."""
        agent = self.get_agent(agent_id)
        if not agent:
            return None
        agent.status = new_status
        self._persist_agent(agent)
        return agent

    def bulk_update_status(self, agent_ids: List[str], new_status: AgentStatusEnum) -> List[AgentPolicyConfig]:
        """Update status for multiple agents at once."""
        updated = []
        for aid in agent_ids:
            res = self.update_agent_status(aid, new_status)
            if res:
                updated.append(res)
        return updated

    def get_agent(self, agent_id: str) -> Optional[AgentPolicyConfig]:
        return self.agents.get(agent_id)

    def list_agents(self) -> List[AgentPolicyConfig]:
        return list(self.agents.values())

    def evaluate_policy(self, req: ActionRequest, max_timeout_ms: Optional[float] = None) -> Tuple[bool, str]:
        """
        Phase 3: Fail-Closed Evaluation Engine
        Wraps rule checks in a strict execution timer & exception guardrail.
        If latency exceeds max_timeout_ms or any error occurs -> VERDICT: BLOCK (Fail-Closed).
        """
        if max_timeout_ms is None:
            max_timeout_ms = DEFAULT_TIMEOUT_MS

        start_time = time.perf_counter()

        try:
            # 1. Agent Existence & Status Check
            agent = self.get_agent(req.agent_id)
            if not agent:
                return False, f"Unknown agent ID '{req.agent_id}'. Request rejected."

            if agent.status == AgentStatusEnum.TERMINATED:
                return False, f"Agent '{req.agent_id}' is TERMINATED by emergency kill switch."

            if agent.status == AgentStatusEnum.PAUSED:
                return False, f"Agent '{req.agent_id}' is PAUSED."

            # 2. Whitelist Action Check
            if req.action_type not in agent.allowed_actions:
                return False, (
                    f"Action '{req.action_type}' is NOT permitted for agent '{req.agent_id}'. "
                    f"Allowed actions: {agent.allowed_actions}."
                )

            # 3. Single Transaction Limit Check
            if req.amount > agent.single_tx_limit:
                return False, (
                    f"Requested amount ₹{req.amount:,.2f} exceeds single transaction limit "
                    f"of ₹{agent.single_tx_limit:,.2f} for agent '{req.agent_id}'."
                )

            # 4. Time-of-Day Window Check
            current_hour = datetime.now().hour
            if not (agent.allowed_start_hour <= current_hour <= agent.allowed_end_hour):
                return False, (
                    f"Action execution restricted. Current hour ({current_hour}:00) is outside "
                    f"allowed operating window ({agent.allowed_start_hour}:00 - {agent.allowed_end_hour}:00)."
                )

            # Latency Timeout Guardrail Check (Fail-Closed)
            elapsed_ms = (time.perf_counter() - start_time) * 1000.0
            if elapsed_ms > max_timeout_ms:
                return False, f"Fail-Closed Guardrail: Policy evaluation exceeded timeout threshold ({elapsed_ms:.2f}ms > {max_timeout_ms}ms)."

            return True, "Dynamic policy checks passed successfully."

        except Exception as e:
            # Fail-Closed Fallback on unexpected errors
            return False, f"Fail-Closed Security Triggered: Policy evaluation exception - {str(e)}"

policy_engine = DynamicPolicyEngine()
