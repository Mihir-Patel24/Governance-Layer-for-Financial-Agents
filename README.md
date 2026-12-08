# SentinelAI — Governance & Safety Layer for Autonomous Financial Agents

SentinelAI is an inline, fail-closed governance, financial risk control, and cryptographic observability layer that sits between autonomous AI agents and downstream financial execution APIs.

---

## Key Capabilities

- **Dynamic Fail-Closed Policy Engine**: Enforces per-agent action whitelists, single-transaction ceilings, time-of-day operating windows, persistent `ACTIVE` / `PAUSED` / `TERMINATED` states, and a configurable `20ms` fail-closed timeout guardrail (`MAX_POLICY_TIMEOUT_MS`).
- **Atomic Multi-Window Spend Caps**: Thread-locked daily and monthly spend reservations (`check_and_reserve` / `release`) preventing concurrent race-condition budget drains.
- **Idempotency & Request-Bound Authorization**: Deduplicates replayed `idempotency_key` requests and verifies per-agent `auth_token` + HMAC-SHA256 `request_signature` bound to `agent_id | action_type | amount | idempotency_key`.
- **ML Anomaly Detection + Real Sliding-Window Velocity**: `scikit-learn` `IsolationForest` evaluating `[amount, hour, velocity, limit_ratio]` with a live 60-second sliding-window velocity tracker; scores `> 0.70` trigger `HITL_REQUIRED`.
- **Human-In-The-Loop (HITL) Resolution Loop**: Pending queue with `APPROVE` / `REJECT` endpoints that record human decisions to the audit ledger and automatically release reserved spend on rejection.
- **Emergency Circuit Breakers**: Global fleet kill switch (`/kill-switch/global` and `/kill-switch/global/reset`) plus per-agent and bulk status controls.
- **Cryptographic SHA-256 Audit Ledger**: Append-only hash-chained ledger from Genesis block, integrity verification, checkpointing (`/audit/checkpoint`), and one-click compliance CSV export.
- **LLM Rationale Explainer**: Groq Llama-3 (`llama-3.3-70b-versatile`) plain-English explanations for blocked/flagged actions with zero-latency structured template fallback.
- **Live Operator Dashboard**: Multi-page HTML/CSS/JS SPA served directly by FastAPI with real-time backend synchronization, multi-agent batch dispatch, bulk fleet actions, HITL review controls, and audit explorer.

---

## Architecture Pipeline

```
Agent ActionRequest
  ├──> Agent Auth & HMAC Request-Bound Signature Check
  ├──> Global Emergency Kill Switch Check
  ├──> Dynamic Policy Engine (Status, Whitelist, Single-Tx Limit, Window, 20ms Fail-Closed)
  ├──> Atomic Multi-Window Spend Cap Reservation (Daily & Monthly)
  ├──> Sliding-Window Velocity + Isolation Forest ML Anomaly Scoring (> 0.70 => HITL_REQUIRED)
  ├──> Groq Llama-3 Plain-English Explanation (or fallback template)
  └──> SHA-256 Hash-Chained Audit Ledger Commit
         └──> Verdict: ALLOW | BLOCK | HITL_REQUIRED
```

---

## Repository Structure

```
.
├── backend/
│   ├── app/
│   │   ├── api/v1/
│   │   │   ├── router.py
│   │   │   └── endpoints/
│   │   │       ├── agents.py          # Agent listing, registration, status & bulk updates
│   │   │       ├── audit.py           # SHA-256 audit log, CSV export, checkpoints
│   │   │       ├── governance.py      # /evaluate, /evaluate-batch, HITL queue & decisions
│   │   │       └── kill_switch.py     # Global kill switch status, trigger & reset
│   │   ├── core/
│   │   │   ├── database.py            # PostgreSQL engine with SQLite fallback
│   │   │   └── enums.py               # VerdictEnum, AgentStatusEnum, WindowTypeEnum
│   │   ├── models/                    # SQLAlchemy ORM models (AgentModel, SpendRecordModel, AuditLedgerModel)
│   │   ├── schemas/                   # Pydantic v2 schemas (ActionRequest/Response, AgentPolicyConfig)
│   │   ├── services/
│   │   │   ├── anomaly_service.py     # Isolation Forest anomaly scorer
│   │   │   ├── audit_service.py       # SHA-256 hash chain & checkpoints
│   │   │   ├── governance_orchestrator.py
│   │   │   ├── hitl_service.py        # HITL pending queue & resolution
│   │   │   ├── kill_switch_service.py
│   │   │   ├── llm_explainer_service.py
│   │   │   ├── policy_engine.py       # Dynamic policy rules + DB persistence
│   │   │   ├── security_service.py    # Agent auth token & HMAC-SHA256 verification
│   │   │   ├── spend_cap_service.py   # Atomic spend cap reservations
│   │   │   └── velocity_service.py    # 60s sliding-window velocity tracker
│   │   └── main.py                    # FastAPI app + CORS + static frontend mount
│   ├── benchmark_ml.py                # 500-trace ML calibration, latency & adversarial suite
│   ├── benchmark_results.json         # Latest ML & latency benchmark output
│   ├── demo_e2e.py                    # Multi-agent concurrent E2E demonstration script
│   ├── test_governance.py             # Core 4-scenario governance & SHA-256 test suite
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── index.html                     # Operator Console UI
│   ├── app.js                         # Live backend sync, multi-agent simulator & HITL controls
│   ├── styles.css
│   └── assets/
└── .gitignore
```

---

## Quick Start

### 1. Configure Environment
Copy `backend/.env.example` to `backend/.env` and set your keys if needed:
```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/sentinelai_db
GROQ_API_KEY=your_groq_api_key_here
MAX_POLICY_TIMEOUT_MS=20.0
```
*(If PostgreSQL is offline locally, the backend automatically falls back to `sqlite:///./sentinelai.db`.)*

### 2. Install Dependencies & Start Server
```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
Open **`http://localhost:8000`** in your browser to access the live **SentinelAI Operator Dashboard**, or **`http://localhost:8000/docs`** for interactive OpenAPI documentation.

---

## Running Tests & Benchmarks

```bash
cd backend

# Core 4-scenario governance & SHA-256 integrity suite
python test_governance.py

# 500-trace ML threshold calibration, latency & adversarial security benchmark
python benchmark_ml.py

# Full 6-step concurrent multi-agent E2E demonstration
python demo_e2e.py
```

### Observed Benchmark Summary (`benchmark_ml.py` on 500 synthetic traces)
- **Threshold `0.70`**: Precision `1.0` | Recall `1.0` | F1 `1.0`
- **ML Inference Latency**: Mean `6.425 ms` | P50 `6.049 ms` | P95 `8.795 ms` | P99 `10.84 ms`
- **Adversarial Tests**: Tampered HMAC amount, forged agent auth token, and disallowed prompt-injection actions all `BLOCK`ed.

---

## Pre-Seeded Multi-Domain Agent Fleet (8 Agents)

| Agent ID | Domain | Role | Single Tx Limit | Daily Cap |
| :--- | :--- | :--- | :---: | :---: |
| `travel-agent-01` | `banking` | Corporate Travel Booking Assistant | ₹15,000 | ₹50,000 |
| `servicing-agent-01` | `banking` | Customer Support Concierge | ₹1,000 | ₹5,000 |
| `subsidy-agent-01` | `government` | Government Direct Subsidy Disbursement | ₹25,000 | ₹50,000 |
| `treasury-agent-01` | `banking` | Treasury & Vendor Settlement | ₹50,000 | ₹2,00,000 |
| `payroll-agent-01` | `enterprise` | Payroll & Contractor Payout | ₹30,000 | ₹1,50,000 |
| `loan-agent-01` | `banking` | Micro-Loan Underwriting & Disbursal | ₹20,000 | ₹1,00,000 |
| `claims-agent-01` | `healthcare` | Health Insurance Claims Settlement | ₹35,000 | ₹1,20,000 |
| `procurement-agent-01` | `enterprise` | Cloud & SaaS Procurement | ₹18,000 | ₹75,000 |

---

## Manual Live Dashboard Verification (`http://localhost:8000`)

1. **Live Backend Sync**: Open `http://localhost:8000` and dispatch an action via PowerShell/Swagger (`POST /api/v1/governance/evaluate`); the dashboard auto-syncs within 3 seconds without refreshing.
2. **Multi-Agent Selection**: Open **Dispatch Test Action**, select multiple agent checkboxes (or the **Crypto Transfer** preset), and submit to execute `/api/v1/governance/evaluate-batch`.
3. **Sliding-Window Velocity & HITL**: Submit 6 rapid requests within 60 seconds on `travel-agent-01` to trigger `HITL_REQUIRED`, then open the row and click **Approve (HITL)** or **Reject & Refund Cap**.
4. **Persistent Fleet State**: Select agents in **Agent Fleet**, click **Pause Selected**, and refresh the page (`F5`) — `PAUSED` state persists in the database and blocks new actions.
5. **Kill Switch & Reset**: Use **HALT FLEET** in **Kill Switch** to block all fleet actions, then click **Reset Circuit Breaker & Resume Fleet** to restore normal operations.
6. **SHA-256 Audit Verification**: Click **Verify Cryptographic Chain** or **Export Compliance CSV** in **Audit Ledger**.

---

## Key API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Gateway health & status |
| `POST` | `/api/v1/governance/evaluate` | Evaluate single `ActionRequest` |
| `POST` | `/api/v1/governance/evaluate-batch` | Evaluate multiple agent actions concurrently |
| `GET` | `/api/v1/governance/hitl/pending` | List HITL-flagged transactions |
| `POST` | `/api/v1/governance/hitl/{request_id}/decision` | Approve or Reject HITL transaction |
| `GET` | `/api/v1/agents/` | List agents & current daily spend |
| `POST` | `/api/v1/agents/register` | Register a new agent policy profile |
| `PATCH` | `/api/v1/agents/{agent_id}/status` | Persist `ACTIVE`, `PAUSED`, or `TERMINATED` |
| `POST` | `/api/v1/agents/bulk-status` | Bulk update multiple agents |
| `GET` | `/api/v1/kill-switch/status` | Global circuit breaker status |
| `POST` | `/api/v1/kill-switch/global` | Trigger global emergency halt |
| `POST` | `/api/v1/kill-switch/global/reset` | Clear global emergency halt |
| `GET` | `/api/v1/audit/audit-log` | Retrieve SHA-256 ledger & integrity check |
| `POST` | `/api/v1/audit/checkpoint` | Create signed ledger integrity checkpoint |
| `GET` | `/api/v1/audit/compliance/export` | Download compliance CSV report |
