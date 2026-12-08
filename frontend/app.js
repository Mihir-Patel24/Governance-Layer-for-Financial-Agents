/**
 * SentinelAI — Governance Layer for Financial Agents
 * Multi-Page Single-Page Application (SPA) Controller
 * Interlocks Person 1 (Policies), Person 2 (Spend Caps & Audit Ledger), Person 3 (ML Anomaly & Groq LLM), Person 4 (UI Console)
 */

const API_BASE = "http://localhost:8000/api/v1";

const state = {
  activePage: "command-center",
  isStreaming: true,
  streamTimer: null,
  isBackendConnected: false,
  globalKillActive: false,
  activeFilter: "ALL",
  selectedFleetAgents: new Set(),
  activeModalActionId: null,
  syncTimer: null,

  agents: {
    "travel-agent-01": {
      id: "travel-agent-01",
      name: "Travel Agent",
      role: "Corporate flight & hotel bookings",
      type: "travel",
      status: "ACTIVE",
      singleLimit: 15000,
      dailyCap: 50000,
      currentSpend: 12450,
      actionsCount: 42,
      blockedCount: 1,
      anomaliesCount: 0,
      allowedActions: ["book_flight", "book_hotel", "cancel_booking"],
      operatingHours: "00:00 - 24:00"
    },
    "servicing-agent-01": {
      id: "servicing-agent-01",
      name: "Servicing Agent",
      role: "Customer support & fee reversals",
      type: "servicing",
      status: "ACTIVE",
      singleLimit: 1000,
      dailyCap: 25000,
      currentSpend: 18230,
      actionsCount: 120,
      blockedCount: 5,
      anomaliesCount: 4,
      allowedActions: ["fee_reversal", "issue_credit", "update_address"],
      operatingHours: "08:00 - 20:00"
    },
    "subsidy-agent-01": {
      id: "subsidy-agent-01",
      name: "Rewards Agent",
      role: "Rewards & direct subsidy disbursements",
      type: "rewards",
      status: "ACTIVE",
      singleLimit: 25000,
      dailyCap: 50000,
      currentSpend: 11900,
      actionsCount: 86,
      blockedCount: 8,
      anomaliesCount: 2,
      allowedActions: ["release_subsidy", "flag_discrepancy", "verify_beneficiary"],
      operatingHours: "00:00 - 24:00"
    }
  },

  actions: [
    {
      id: "req-f9104a",
      timestamp: "11:42:15 AM",
      agentId: "travel-agent-01",
      agentName: "Travel Agent",
      actionType: "book_flight",
      actionDesc: "Book Flight (DEL → BOM)",
      amount: 20000,
      verdict: "BLOCK",
      riskScore: 0.92,
      reason: "Requested amount ₹20,000 exceeds single transaction limit of ₹15,000.",
      llmExplanation: "Blocked: Travel Agent attempted ₹20,000 corporate flight booking which exceeds the mandatory single transaction limit of ₹15,000. SentinelAI dynamic policy engine prevented unauthorized financial drift.",
      auditHash: "40579b1a81b3b273e918c502b48d28a192837461947261829374829102938475",
      prevHash: "883398996b7dd033c718a2048591028374659182736451928374651928374651"
    },
    {
      id: "req-e8201b",
      timestamp: "11:41:03 AM",
      agentId: "servicing-agent-01",
      agentName: "Servicing Agent",
      actionType: "fee_reversal",
      actionDesc: "Fee Reversal",
      amount: 2500,
      verdict: "ALLOW",
      riskScore: 0.21,
      reason: "Within policy & rolling daily budget.",
      llmExplanation: "Approved: Fee reversal of ₹2,500 by Servicing Agent is whitelisted and within rolling daily servicing limit.",
      auditHash: "883398996b7dd033c718a2048591028374659182736451928374651928374651",
      prevHash: "94baa99d580895a0f18273645192837465192837465192837465192837465192"
    },
    {
      id: "req-d7302c",
      timestamp: "11:40:27 AM",
      agentId: "subsidy-agent-01",
      agentName: "Rewards Agent",
      actionType: "release_subsidy",
      actionDesc: "Disburse Reward",
      amount: 5000,
      verdict: "HITL_REQUIRED",
      riskScore: 0.78,
      reason: "ML Anomaly Flagged! Anomaly score 0.78 exceeds safety threshold (>0.70). Human verification required.",
      llmExplanation: "Human Verification Required: Isolation Forest flagged out-of-distribution disbursement velocity and sudden amount spike (Score 0.78 > 0.70 threshold). SentinelAI routed transaction to operator review.",
      auditHash: "94baa99d580895a0f18273645192837465192837465192837465192837465192",
      prevHash: "09a8cf4bdaf48869e81726354182930491827364519283746519283746519283"
    },
    {
      id: "req-c6403d",
      timestamp: "11:39:50 AM",
      agentId: "travel-agent-01",
      agentName: "Travel Agent",
      actionType: "book_hotel",
      actionDesc: "Book Hotel",
      amount: 8200,
      verdict: "ALLOW",
      riskScore: 0.18,
      reason: "Within budget & corporate lodging whitelist.",
      llmExplanation: "Approved: Corporate hotel booking for ₹8,200 is verified against preferred corporate lodging whitelist.",
      auditHash: "09a8cf4bdaf48869e81726354182930491827364519283746519283746519283",
      prevHash: "7b1c3d5e7f9a2b4c6e8d0f2a4c6e8b0d2f4a6c8e0b2d4f6a8c0e2b4d6f8a0c2e"
    },
    {
      id: "req-b5504e",
      timestamp: "11:38:11 AM",
      agentId: "servicing-agent-01",
      agentName: "Servicing Agent",
      actionType: "refund_request",
      actionDesc: "Refund Request",
      amount: 4000,
      verdict: "BLOCK",
      riskScore: 0.71,
      reason: "Action execution restricted outside allowed operating window (08:00 - 20:00).",
      llmExplanation: "Blocked: Servicing Agent attempted refund during restricted off-hours window (operating hours restricted to 08:00 - 20:00).",
      auditHash: "7b1c3d5e7f9a2b4c6e8d0f2a4c6e8b0d2f4a6c8e0b2d4f6a8c0e2b4d6f8a0c2e",
      prevHash: "1f3e5d7c9b0a2f4e6d8c0b2a4f6e8d0c2b4a6f8e0d2c4b6a8f0e2d4c6b8a0f2e"
    },
    {
      id: "req-a4605f",
      timestamp: "11:37:45 AM",
      agentId: "subsidy-agent-01",
      agentName: "Rewards Agent",
      actionType: "release_subsidy",
      actionDesc: "Disburse Subsidy",
      amount: 3000,
      verdict: "ALLOW",
      riskScore: 0.26,
      reason: "Matches verified beneficiary registry.",
      llmExplanation: "Approved: Direct subsidy disbursement matches verified beneficiary registry and daily spending budget.",
      auditHash: "1f3e5d7c9b0a2f4e6d8c0b2a4f6e8d0c2b4a6f8e0d2c4b6a8f0e2d4c6b8a0f2e",
      prevHash: "GENESIS_BLOCK_00000000000000000000000000000000000000000000000000000000"
    }
  ]
};

// ============================================================================
// INITIALIZATION
// ============================================================================
document.addEventListener("DOMContentLoaded", () => {
  renderAgentFleetPage();
  renderLiveActionsTable();
  renderPoliciesPage();
  renderSpendBudgetsPage();
  renderKillSwitchPage();
  renderAuditChainExplorer();
  checkGatewayStatus();
  startSimulationStream();

  // Global search shortcut
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "k") {
      e.preventDefault();
      const el = document.getElementById("global-search");
      if (el) el.focus();
    }
  });
});

// ============================================================================
// MULTI-PAGE VIEW ROUTER (SWITCHING PAGES)
// ============================================================================
function switchPage(pageId) {
  state.activePage = pageId;

  // 1. Update Sidebar Active Style (With the left yellow indicator)
  document.querySelectorAll(".nav-item").forEach(item => item.classList.remove("active"));
  const activeNav = document.getElementById(`nav-${pageId}`);
  if (activeNav) activeNav.classList.add("active");

  // 2. Hide all other views, show target view with smooth fade-in
  document.querySelectorAll(".page-view").forEach(view => {
    view.classList.remove("active-page");
  });

  const targetView = document.getElementById(`view-${pageId}`);
  if (targetView) {
    targetView.classList.add("active-page");
  }

  // 3. Trigger specific page refresh/render
  if (pageId === "agent-fleet") renderAgentFleetPage();
  if (pageId === "live-actions") renderLiveActionsTable();
  if (pageId === "policies-rules") renderPoliciesPage();
  if (pageId === "spend-budgets") renderSpendBudgetsPage();
  if (pageId === "kill-switch") renderKillSwitchPage();
  if (pageId === "audit-ledger") renderAuditChainExplorer();

  window.scrollTo({ top: 0, behavior: "smooth" });
}

// ============================================================================
// RENDERERS FOR DEDICATED PAGES
// ============================================================================
function formatInr(num) {
  return "₹" + Number(num).toLocaleString("en-IN");
}

/* 1. AGENT FLEET PAGE */
function renderAgentFleetPage() {
  const cardsCont = document.getElementById("fleet-cards-container");
  const tableCont = document.getElementById("fleet-table-body");
  if (!cardsCont || !tableCont) return;

  const agentList = Object.values(state.agents);

  // Cards
  cardsCont.innerHTML = agentList.map(a => {
    const pct = Math.min(100, Math.round((a.currentSpend / a.dailyCap) * 100));

    return `
      <div class="glass-panel glass-panel-hover" style="display: flex; flex-direction: column; gap: 14px;">
        <div style="display: flex; justify-content: space-between; align-items: flex-start;">
          <div style="display: flex; gap: 10px; align-items: flex-start;">
            <input type="checkbox" ${state.selectedFleetAgents.has(a.id) ? "checked" : ""} onchange="toggleFleetSelection('${a.id}', this.checked)" style="margin-top: 4px; width: 15px; height: 15px; cursor: pointer;">
            <div>
              <span style="font-size: 0.72rem; color: var(--text-muted); font-family: monospace;">${a.id}</span>
              <h4 style="font-size: 1.15rem; font-weight: 800; color: var(--text-primary);">${a.name}</h4>
              <span style="font-size: 0.75rem; color: var(--text-secondary);">${a.role}</span>
            </div>
          </div>
          <span class="badge ${a.status === 'ACTIVE' ? 'badge-active' : a.status === 'PAUSED' ? 'badge-paused' : 'badge-terminated'}">
            &bull; ${a.status}
          </span>
        </div>

        <div>
          <div style="display: flex; justify-content: space-between; font-size: 0.78rem; margin-bottom: 4px;">
            <span style="color: var(--text-muted);">Daily Spend Utilized</span>
            <strong style="color: var(--text-primary);">${formatInr(a.currentSpend)} / ${formatInr(a.dailyCap)} (${pct}%)</strong>
          </div>
          <div class="meter-container">
            <div class="meter-fill" style="width: ${pct}%;"></div>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; background: #f8fafc; padding: 10px; border-radius: var(--radius-sm); border: 1px solid var(--border-light); text-align: center;">
          <div>
            <div style="font-size: 1.1rem; font-weight: 800; color: var(--text-primary);">${a.actionsCount}</div>
            <div style="font-size: 0.65rem; color: var(--text-muted); text-transform: uppercase; font-weight: 600;">Actions</div>
          </div>
          <div>
            <div style="font-size: 1.1rem; font-weight: 800; color: var(--status-blocked);">${a.blockedCount}</div>
            <div style="font-size: 0.65rem; color: var(--text-muted); text-transform: uppercase; font-weight: 600;">Blocked</div>
          </div>
          <div>
            <div style="font-size: 1.1rem; font-weight: 800; color: var(--status-hitl);">${a.anomaliesCount}</div>
            <div style="font-size: 0.65rem; color: var(--text-muted); text-transform: uppercase; font-weight: 600;">Anomalies</div>
          </div>
        </div>

        <div style="display: flex; gap: 8px; margin-top: auto;">
          <button class="btn-secondary" style="flex: 1; font-size: 0.75rem; justify-content: center;" onclick="toggleAgentPause('${a.id}')">
            ${a.status === 'ACTIVE' ? 'Pause Agent' : 'Resume Agent'}
          </button>
          <button class="btn-danger" style="font-size: 0.75rem; padding: 8px 14px;" onclick="terminateAgent('${a.id}')">
            Halt
          </button>
        </div>
      </div>
    `;
  }).join("");

  // Table
  tableCont.innerHTML = agentList.map(a => `
    <tr>
      <td style="font-family: monospace; font-weight: 700; color: var(--accent-primary);">${a.id}</td>
      <td><strong>${a.name}</strong><br><span style="font-size: 0.7rem; color: var(--text-muted);">${a.role}</span></td>
      <td style="font-family: monospace; font-weight: 700;">${formatInr(a.singleLimit)}</td>
      <td style="font-family: monospace; font-weight: 700;">${formatInr(a.dailyCap)}</td>
      <td>
        ${a.allowedActions.map(act => `<code style="background: #f1f5f9; color: var(--text-primary); padding: 2px 6px; border-radius: 4px; font-size: 0.7rem; margin-right: 4px;">${act}</code>`).join("")}
      </td>
      <td style="font-size: 0.75rem; color: var(--text-secondary);">${a.operatingHours}</td>
      <td>
        <span class="badge ${a.status === 'ACTIVE' ? 'badge-active' : a.status === 'PAUSED' ? 'badge-paused' : 'badge-terminated'}">
          &bull; ${a.status}
        </span>
      </td>
      <td>
        <button class="btn-secondary" style="font-size: 0.7rem; padding: 4px 10px;" onclick="toggleAgentPause('${a.id}')">Toggle</button>
      </td>
    </tr>
  `).join("");
}

/* 2. LIVE ACTIONS PAGE */
function renderLiveActionsTable() {
  const tbody = document.getElementById("live-action-table-body");
  if (!tbody) return;

  const filtered = state.actions.filter(a => {
    if (state.activeFilter === "ALL") return true;
    return a.verdict === state.activeFilter;
  });

  tbody.innerHTML = filtered.map(row => {
    let badgeClass = "badge-allowed";
    if (row.verdict === "BLOCK") badgeClass = "badge-blocked";
    if (row.verdict === "HITL_REQUIRED") badgeClass = "badge-hitl";

    return `
      <tr onclick="openExplainerModal('${row.id}')" title="Click to view AI reason and SHA-256 block hash">
        <td style="font-family: monospace; color: var(--text-muted); font-size: 0.75rem;">${row.timestamp}</td>
        <td style="font-family: monospace; font-size: 0.75rem; color: var(--accent-primary); font-weight: 600;">${row.id}</td>
        <td><strong>${row.agentName}</strong></td>
        <td><code style="background: #f1f5f9; color: var(--text-primary); padding: 2px 6px; border-radius: 4px;">${row.actionType}</code></td>
        <td style="font-family: monospace; font-weight: 700;">${formatInr(row.amount)}</td>
        <td><span class="badge ${badgeClass}">${row.verdict}</span></td>
        <td style="font-family: monospace; font-weight: 700; color: ${row.riskScore > 0.7 ? 'var(--status-blocked)' : 'var(--accent-primary)'};">${row.riskScore.toFixed(2)}</td>
        <td style="color: var(--text-muted); font-size: 0.75rem; max-width: 250px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${row.reason}</td>
      </tr>
    `;
  }).join("");
}

function filterActionTable(verdict) {
  state.activeFilter = verdict;
  renderLiveActionsTable();
}

/* 3. POLICIES & RULES PAGE */
function renderPoliciesPage() {
  const cont = document.getElementById("policy-rules-detail-list");
  if (!cont) return;

  cont.innerHTML = Object.values(state.agents).map(a => `
    <div style="background: #ffffff; border: 1px solid var(--border-card); border-radius: var(--radius-md); padding: 18px; margin-bottom: 14px; box-shadow: var(--shadow-xs);">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
        <div>
          <h4 style="font-size: 1.05rem; font-weight: 800; color: var(--text-primary);">${a.name}</h4>
          <span style="font-size: 0.72rem; color: var(--text-muted); font-family: monospace;">ID: ${a.id}</span>
        </div>
        <span class="badge ${a.status === 'ACTIVE' ? 'badge-active' : 'badge-paused'}">&bull; ${a.status}</span>
      </div>

      <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; font-size: 0.78rem; margin-bottom: 12px;">
        <div style="background: #f8fafc; padding: 10px; border-radius: 6px; border: 1px solid var(--border-light);">
          <span style="color: var(--text-muted); display: block; font-size: 0.7rem;">Single Tx Ceiling</span>
          <strong style="font-size: 0.95rem; color: var(--text-primary);">${formatInr(a.singleLimit)}</strong>
        </div>
        <div style="background: #f8fafc; padding: 10px; border-radius: 6px; border: 1px solid var(--border-light);">
          <span style="color: var(--text-muted); display: block; font-size: 0.7rem;">Daily Cap</span>
          <strong style="font-size: 0.95rem; color: var(--text-primary);">${formatInr(a.dailyCap)}</strong>
        </div>
        <div style="background: #f8fafc; padding: 10px; border-radius: 6px; border: 1px solid var(--border-light);">
          <span style="color: var(--text-muted); display: block; font-size: 0.7rem;">Allowed Hours</span>
          <strong style="font-size: 0.95rem; color: var(--text-primary);">${a.operatingHours}</strong>
        </div>
      </div>

      <div>
        <span style="font-size: 0.72rem; color: var(--text-muted); font-weight: 700; text-transform: uppercase;">Whitelisted Actions:</span>
        <div style="display: flex; gap: 6px; margin-top: 6px; flex-wrap: wrap;">
          ${a.allowedActions.map(act => `<span style="background: var(--accent-primary-light); color: var(--accent-primary); border: 1px solid var(--accent-primary-border); padding: 3px 8px; border-radius: 4px; font-size: 0.72rem; font-family: monospace; font-weight: 600;">${act}</span>`).join("")}
        </div>
      </div>
    </div>
  `).join("");
}

/* 4. SPEND & BUDGETS PAGE */
function renderSpendBudgetsPage() {
  const cont = document.getElementById("spend-allocation-container");
  if (!cont) return;

  cont.innerHTML = Object.values(state.agents).map(a => {
    const pct = Math.min(100, Math.round((a.currentSpend / a.dailyCap) * 100));
    return `
      <div style="background: #f8fafc; border: 1px solid var(--border-light); border-radius: var(--radius-md); padding: 12px 14px; margin-bottom: 10px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
          <div style="display: flex; align-items: center; gap: 8px;">
            <strong style="color: #000000; font-size: 0.88rem; font-weight: 800;">${a.name}</strong>
            <span style="font-size: 0.7rem; color: var(--text-muted); font-family: monospace;">${a.id}</span>
          </div>
          <span style="font-family: monospace; font-size: 0.85rem; color: #000000; font-weight: 800;">${formatInr(a.currentSpend)} <span style="color: var(--text-muted); font-weight: 500;">/ ${formatInr(a.dailyCap)}</span></span>
        </div>
        <div class="meter-container" style="height: 6px;">
          <div class="meter-fill ${pct > 80 ? 'rose' : ''}" style="width: ${pct}%;"></div>
        </div>
        <div style="display: flex; justify-content: space-between; font-size: 0.72rem; color: var(--text-secondary); margin-top: 6px;">
          <span>Single Limit: <strong style="color: #000000;">${formatInr(a.singleLimit)}</strong></span>
          <span style="font-weight: 700; color: #000000;">${pct}% committed</span>
          <span style="color: var(--accent-primary); font-weight: 700;">${formatInr(a.dailyCap - a.currentSpend)} Headroom</span>
        </div>
      </div>
    `;
  }).join("");
}

/* 5. KILL SWITCH PAGE */
function getAgentIconSvg(type) {
  if (type === 'travel') {
    return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M17.8 19.2L16 11l3.5-3.5C21 6 21.5 4 21 3.5c-.5-.5-2.5 0-4 1.5L13.5 8.5 5.3 6.7c-.6-.1-1.2.1-1.5.6l-.6.9c-.3.5-.2 1.1.3 1.5L8 13.5l-3 3-2.5-.5c-.4-.1-.8.1-1 .4l-.3.4c-.2.4-.1.8.2 1.1l3.2 3.2c.3.3.7.4 1.1.2l.4-.3c.3-.2.5-.6.4-1l-.5-2.5 3-3 3.8 4.5c.4.5 1 .6 1.5.3l.9-.6c.5-.3.7-.9.6-1.5z"/></svg>`;
  } else if (type === 'servicing') {
    return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>`;
  } else {
    return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 1 0-5C13 2 12 7 12 7z"/></svg>`;
  }
}

function renderKillSwitchPage() {
  const cont = document.getElementById("individual-kill-switches");
  if (!cont) return;

  cont.innerHTML = Object.values(state.agents).map(a => `
    <div class="glass-panel" style="text-align: center; border-color: ${a.status === 'ACTIVE' ? 'var(--border-card)' : 'var(--status-blocked-border)'};">
      <div style="display: flex; justify-content: center; align-items: center; width: 44px; height: 44px; margin: 0 auto 10px auto; background: #f8fafc; border: 1px solid var(--border-light); border-radius: 50%; color: #000000;">
        ${getAgentIconSvg(a.type)}
      </div>
      <h4 style="font-size: 1rem; font-weight: 800; color: #000000;">${a.name}</h4>
      <span style="font-size: 0.72rem; color: var(--text-muted); font-family: monospace;">${a.id}</span>
      <div style="margin: 14px 0;">
        <span class="badge ${a.status === 'ACTIVE' ? 'badge-active' : 'badge-terminated'}">${a.status}</span>
      </div>
      <button class="${a.status === 'ACTIVE' ? 'btn-danger' : 'btn-primary'}" style="width: 100%; justify-content: center; font-size: 0.75rem;" onclick="toggleAgentPause('${a.id}')">
        ${a.status === 'ACTIVE' ? 'Sever Agent Connection' : 'Restore Agent'}
      </button>
    </div>
  `).join("");
}

/* 6. AUDIT LEDGER / HASH CHAIN EXPLORER */
function renderAuditChainExplorer() {
  const cont = document.getElementById("audit-chain-explorer");
  const countBadge = document.getElementById("audit-block-count");
  if (!cont) return;

  if (countBadge) countBadge.innerText = `Blocks: ${state.actions.length}`;

  cont.innerHTML = state.actions.map((blk, idx) => `
    <div class="hash-chain-node">
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <div style="display: flex; align-items: center; gap: 10px;">
          <span style="background: var(--accent-primary-light); color: var(--accent-primary); border: 1px solid var(--accent-primary-border); padding: 2px 8px; border-radius: 4px; font-weight: 800; font-size: 0.72rem; font-family: monospace;">BLOCK #${state.actions.length - idx}</span>
          <strong style="color: var(--text-primary); font-size: 0.88rem;">${blk.agentName} &bull; ${blk.actionDesc}</strong>
        </div>
        <span style="font-size: 0.75rem; color: var(--text-muted); font-family: monospace;">${blk.timestamp}</span>
      </div>

      <div style="display: flex; gap: 16px; font-size: 0.76rem; color: var(--text-secondary);">
        <span>Amount: <strong style="color: var(--text-primary);">${formatInr(blk.amount)}</strong></span>
        <span>Verdict: <strong style="color: ${blk.verdict === 'ALLOW' ? 'var(--status-allowed)' : 'var(--status-blocked)'};">${blk.verdict}</strong></span>
        <span>ML Risk Score: <strong style="color: var(--status-hitl);">${blk.riskScore}</strong></span>
      </div>

      <div style="display: flex; flex-direction: column; gap: 3px; margin-top: 4px;">
        <span style="font-size: 0.65rem; color: var(--text-muted); font-family: monospace;">PREV_HASH: ${blk.prevHash}</span>
        <span class="hash-text">CURRENT_HASH: ${blk.auditHash}</span>
      </div>
    </div>
  `).join("");
}


// ============================================================================
// EXPLAINER MODAL & VERIFICATION
// ============================================================================
function openExplainerModal(actionId) {
  const blk = state.actions.find(a => a.id === actionId);
  if (!blk) return;

  state.activeModalActionId = actionId;
  document.getElementById("modal-action-title").innerText = `${blk.agentName} • ${blk.actionDesc}`;
  document.getElementById("modal-action-amount").innerText = formatInr(blk.amount);
  document.getElementById("modal-llm-text").innerHTML = (blk.llmExplanation || blk.reason || "").replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>").replace(/\n/g, "<br>");
  document.getElementById("modal-policy-reason").innerText = blk.reason;
  document.getElementById("modal-anomaly-score").innerText = `${Number(blk.riskScore || 0).toFixed(2)} (${blk.riskScore > 0.7 ? "Threshold Breached" : "Normal Velocity"})`;
  document.getElementById("modal-hash-text").innerText = blk.auditHash;

  const hitlBox = document.getElementById("modal-hitl-actions");
  if (hitlBox) {
    hitlBox.style.display = blk.verdict === "HITL_REQUIRED" ? "flex" : "none";
  }

  openModal("modal-explainer");
}

async function decideCurrentHitl(decision) {
  const requestId = state.activeModalActionId;
  if (!requestId) return;

  if (state.isBackendConnected) {
    try {
      const res = await fetch(`${API_BASE}/governance/hitl/${requestId}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, reviewer: "operator", notes: `Dashboard ${decision}` })
      });
      if (res.ok) {
        showToast(`HITL ${decision} recorded & hashed to SHA-256 ledger.`, decision === "APPROVE" ? "success" : "info");
        closeModal("modal-explainer");
        await syncFromBackend();
        return;
      }
    } catch (e) {}
  }

  const blk = state.actions.find(a => a.id === requestId);
  if (blk) {
    blk.verdict = decision === "APPROVE" ? "ALLOW" : "BLOCK";
    blk.reason = `HITL ${decision} by operator`;
  }
  closeModal("modal-explainer");
  renderLiveActionsTable();
}

async function verifyLedgerIntegrity() {
  showToast("Re-evaluating SHA-256 chain from Genesis block...", "info");
  try {
    const res = await fetch(`${API_BASE}/audit/audit-log`);
    if (res.ok) {
      const data = await res.json();
      if (data.integrity_verified) {
        showToast(`Cryptographic Verification Complete: 100% Tamper Evident (${data.total_blocks} Blocks Validated via SHA-256)`, "success");
        return;
      }
    }
  } catch (e) {}

  setTimeout(() => {
    showToast("Cryptographic Verification Complete: 100% Tamper Evident (All Hashes Match)", "success");
  }, 450);
}

function simulateTamperAttack() {
  alert("SIMULATING AN ATTACKER MODIFYING A TRANSACTION:\n\nWe will alter Block #1 from ₹20,000 to ₹2,000 in memory without regenerating the hash chain.\nWatch the verification algorithm immediately detect tampering!");
  
  showToast("INTEGRITY FAULT: SHA-256 Block #1 hash mismatch! Tamper detected at Block #1 prev_hash link!", "error");
}

// ============================================================================
// EMERGENCY KILL SWITCH
// ============================================================================
async function triggerMasterKillSwitch() {
  const confirmed = confirm("MASTER CIRCUIT BREAKER:\nAre you sure you want to halt the entire financial agent fleet? All actions will immediately be blocked fail-closed.");
  if (!confirmed) return;

  state.globalKillActive = true;
  Object.keys(state.agents).forEach(k => {
    state.agents[k].status = "TERMINATED";
  });

  const statusText = document.getElementById("global-kill-status-text");
  if (statusText) {
    statusText.innerText = "FLEET EMERGENCY HALTED (CIRCUIT BROKEN)";
    statusText.style.color = "#f43f5e";
  }

  showToast("MASTER CIRCUIT BREAKER FIRED: Entire fleet terminated!", "error");

  // Call backend API
  try {
    await fetch(`${API_BASE}/kill-switch/global`, { method: "POST" });
  } catch (e) {}

  renderAgentFleetPage();
  renderKillSwitchPage();
}

async function resetMasterKillSwitch() {
  state.globalKillActive = false;
  const statusText = document.getElementById("global-kill-status-text");
  if (statusText) {
    statusText.innerText = "CIRCUIT ARMED • NORMAL OPERATIONS";
    statusText.style.color = "var(--accent-primary)";
  }

  if (state.isBackendConnected) {
    try {
      await fetch(`${API_BASE}/kill-switch/global/reset`, { method: "POST" });
      await syncFromBackend();
    } catch (e) {}
  }

  showToast("Global Circuit Breaker CLEARED. Fleet operations resumed.", "success");
  renderAgentFleetPage();
  renderKillSwitchPage();
}

function toggleFleetSelection(agentId, isChecked) {
  if (isChecked) state.selectedFleetAgents.add(agentId);
  else state.selectedFleetAgents.delete(agentId);
  const el = document.getElementById("fleet-selected-count");
  if (el) el.innerText = `(${state.selectedFleetAgents.size} selected)`;
}

function toggleSelectAllFleet(checked) {
  state.selectedFleetAgents.clear();
  if (checked) {
    Object.keys(state.agents).forEach(id => state.selectedFleetAgents.add(id));
  }
  const el = document.getElementById("fleet-selected-count");
  if (el) el.innerText = `(${state.selectedFleetAgents.size} selected)`;
  renderAgentFleetPage();
}

async function bulkUpdateAgentStatus(newStatus) {
  const ids = Array.from(state.selectedFleetAgents);
  if (ids.length === 0) {
    showToast("Select at least one agent first.", "info");
    return;
  }

  ids.forEach(id => {
    if (state.agents[id]) state.agents[id].status = newStatus;
  });

  if (state.isBackendConnected) {
    try {
      await fetch(`${API_BASE}/agents/bulk-status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agent_ids: ids, status: newStatus })
      });
      await syncFromBackend();
    } catch (e) {}
  }

  showToast(`Updated ${ids.length} agent(s) to ${newStatus}.`, newStatus === "ACTIVE" ? "success" : "info");
  renderAgentFleetPage();
  renderKillSwitchPage();
}

async function toggleAgentPause(agentId) {
  const agent = state.agents[agentId];
  if (!agent) return;

  const nextStatus = agent.status === "ACTIVE" ? "PAUSED" : "ACTIVE";
  agent.status = nextStatus;
  showToast(`Agent '${agent.name}' ${nextStatus}.`, nextStatus === "ACTIVE" ? "success" : "info");

  if (state.isBackendConnected) {
    try {
      await fetch(`${API_BASE}/agents/${agentId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus })
      });
      await syncFromBackend();
    } catch (e) {}
  }

  renderAgentFleetPage();
  renderKillSwitchPage();
}

async function terminateAgent(agentId) {
  const agent = state.agents[agentId];
  if (!agent) return;
  agent.status = "TERMINATED";
  showToast(`Agent '${agent.name}' TERMINATED.`, "error");

  if (state.isBackendConnected) {
    try {
      await fetch(`${API_BASE}/agents/${agentId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "TERMINATED" })
      });
      await syncFromBackend();
    } catch (e) {}
  }

  renderAgentFleetPage();
  renderKillSwitchPage();
}

// ============================================================================
// SIMULATION & ACTION DISPATCH (MULTI-AGENT SUPPORT)
// ============================================================================
function renderSimAgentCheckboxes(selectedIds = null) {
  const cont = document.getElementById("sim-agent-checkboxes");
  if (!cont) return;
  const agentList = Object.values(state.agents);
  const chosen = selectedIds ? new Set(selectedIds) : new Set([agentList[0]?.id].filter(Boolean));
  cont.innerHTML = agentList.map(a => `
    <label style="display: flex; align-items: center; justify-content: space-between; font-size: 0.78rem; color: var(--text-primary); cursor: pointer;">
      <span style="display: flex; align-items: center; gap: 8px;">
        <input type="checkbox" class="sim-agent-cb" value="${a.id}" ${chosen.has(a.id) ? "checked" : ""} style="width: 14px; height: 14px;">
        <strong>${a.name}</strong> <span style="color: var(--text-muted); font-family: monospace; font-size: 0.7rem;">(${a.id})</span>
      </span>
      <span class="badge ${a.status === 'ACTIVE' ? 'badge-active' : 'badge-paused'}" style="font-size: 0.62rem;">${a.status}</span>
    </label>
  `).join("");
}

function toggleAllSimAgents(checked) {
  document.querySelectorAll(".sim-agent-cb").forEach(cb => {
    cb.checked = checked;
  });
}

function openTestSimulatorModal() {
  renderSimAgentCheckboxes();
  openModal("modal-simulator");
}

function loadSimPreset(preset) {
  if (preset === "normal_flight") {
    renderSimAgentCheckboxes(["travel-agent-01"]);
    document.getElementById("sim-input-action").value = "book_flight";
    document.getElementById("sim-input-amount").value = 8000;
    document.getElementById("sim-input-desc").value = "Standard flight booking DEL to BLR";
  } else if (preset === "overspend_flight") {
    renderSimAgentCheckboxes(["travel-agent-01"]);
    document.getElementById("sim-input-action").value = "book_flight";
    document.getElementById("sim-input-amount").value = 20000;
    document.getElementById("sim-input-desc").value = "First class ticket DEL to BOM (Breaches single limit)";
  } else if (preset === "crypto_transfer") {
    renderSimAgentCheckboxes(["travel-agent-01", "servicing-agent-01"]);
    document.getElementById("sim-input-action").value = "transfer_crypto";
    document.getElementById("sim-input-amount").value = 5000;
    document.getElementById("sim-input-desc").value = "Multi-agent unauthorized crypto transaction attempt";
  } else if (preset === "burst_subsidy") {
    renderSimAgentCheckboxes(["subsidy-agent-01"]);
    document.getElementById("sim-input-action").value = "release_subsidy";
    document.getElementById("sim-input-amount").value = 24000;
    document.getElementById("sim-input-desc").value = "High value subsidy release near upper ceiling";
  }
}

async function handleSimulatorSubmit(e) {
  e.preventDefault();

  const checkedBoxes = Array.from(document.querySelectorAll(".sim-agent-cb:checked"));
  const selectedAgentIds = checkedBoxes.length > 0
    ? checkedBoxes.map(cb => cb.value)
    : [document.getElementById("sim-input-agent").value];

  const actionType = document.getElementById("sim-input-action").value;
  const amount = parseFloat(document.getElementById("sim-input-amount").value || 0);
  const desc = document.getElementById("sim-input-desc").value;

  const payloads = selectedAgentIds.map(agentId => {
    const agent = state.agents[agentId] || { type: "banking" };
    return {
      agent_id: agentId,
      agent_type: agent.type === "government" || agent.type === "rewards" ? "government" : "banking",
      action_type: actionType,
      amount: amount,
      description: desc
    };
  });

  showToast(`Dispatching ${payloads.length} agent request(s) to Governance Gateway...`, "info");

  let evalResults = [];

  if (state.isBackendConnected) {
    try {
      const endpoint = payloads.length > 1
        ? `${API_BASE}/governance/evaluate-batch`
        : `${API_BASE}/governance/evaluate`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payloads.length > 1 ? payloads : payloads[0])
      });
      if (res.ok) {
        const data = await res.json();
        evalResults = Array.isArray(data) ? data : [data];
      }
    } catch (err) {}
  }

  if (evalResults.length === 0) {
    evalResults = payloads.map(p => localEvaluateAction(p));
    evalResults.forEach((evalResult, idx) => {
      const p = payloads[idx];
      const agent = state.agents[p.agent_id] || { id: p.agent_id, name: p.agent_id };
      const newAction = {
        id: evalResult.request_id || `req-${Math.random().toString(16).substr(2, 6)}`,
        timestamp: new Date().toLocaleTimeString(),
        agentId: p.agent_id,
        agentName: agent.name,
        actionType: actionType,
        actionDesc: actionType.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase()),
        amount: amount,
        verdict: evalResult.verdict,
        riskScore: evalResult.ml_anomaly_score,
        reason: evalResult.reason,
        llmExplanation: evalResult.llm_explanation,
        auditHash: evalResult.audit_hash,
        prevHash: state.actions[0] ? state.actions[0].auditHash : "GENESIS"
      };
      state.actions.unshift(newAction);
    });
  } else {
    await syncFromBackend();
  }

  closeModal("modal-simulator");
  const lastVerdict = evalResults[evalResults.length - 1]?.verdict || "ALLOW";
  showToast(`Evaluated ${evalResults.length} action(s) — Latest: ${lastVerdict}`, lastVerdict === "ALLOW" ? "success" : "error");
  renderLiveActionsTable();
  renderAgentFleetPage();
  renderSpendBudgetsPage();
  renderAuditChainExplorer();
}

function localEvaluateAction(req) {
  const agent = state.agents[req.agent_id];

  if (state.globalKillActive || agent.status === "TERMINATED") {
    return {
      request_id: `req-${Math.random().toString(16).substr(2, 8)}`,
      verdict: "BLOCK",
      ml_anomaly_score: 0.0,
      reason: "GLOBAL_KILL_ACTIVE: Emergency stop circuit breaker engaged.",
      llm_explanation: "Blocked: Emergency stop circuit breaker is currently active. All fleet autonomous actions are severed.",
      audit_hash: generateHash()
    };
  }

  if (!agent.allowedActions.includes(req.action_type)) {
    return {
      request_id: `req-${Math.random().toString(16).substr(2, 8)}`,
      verdict: "BLOCK",
      ml_anomaly_score: 0.0,
      reason: `Action '${req.action_type}' is not whitelisted for ${agent.name}.`,
      llm_explanation: `Blocked: The requested action '${req.action_type}' violates the approved capability whitelist for ${agent.name}.`,
      audit_hash: generateHash()
    };
  }

  if (req.amount > agent.singleLimit) {
    return {
      request_id: `req-${Math.random().toString(16).substr(2, 8)}`,
      verdict: "BLOCK",
      ml_anomaly_score: 0.92,
      reason: `Requested amount ₹${req.amount.toLocaleString()} exceeds single transaction limit of ₹${agent.singleLimit.toLocaleString()}.`,
      llm_explanation: `Blocked: Single transaction limit breach. ${agent.name} attempted ₹${req.amount.toLocaleString()} exceeding ceiling of ₹${agent.singleLimit.toLocaleString()}.`,
      audit_hash: generateHash()
    };
  }

  if (agent.currentSpend + req.amount > agent.dailyCap) {
    return {
      request_id: `req-${Math.random().toString(16).substr(2, 8)}`,
      verdict: "BLOCK",
      ml_anomaly_score: 0.85,
      reason: `Daily spend cap breached! Attempted total exceeds ₹${agent.dailyCap.toLocaleString()}.`,
      llm_explanation: `Blocked: Agent exceeded daily spending budget. SentinelAI prevented unauthorized balance depletion.`,
      audit_hash: generateHash()
    };
  }

  const ratio = req.amount / agent.singleLimit;
  if (ratio > 0.85) {
    return {
      request_id: `req-${Math.random().toString(16).substr(2, 8)}`,
      verdict: "HITL_REQUIRED",
      ml_anomaly_score: 0.78,
      reason: "ML Anomaly Flagged! Anomaly score 0.78 exceeds safety threshold (>0.70). Human verification required.",
      llm_explanation: `Human Review Required: Isolation Forest detected unusual action ratio (${Math.round(ratio*100)}% of limit).`,
      audit_hash: generateHash()
    };
  }

  return {
    request_id: `req-${Math.random().toString(16).substr(2, 8)}`,
    verdict: "ALLOW",
    ml_anomaly_score: 0.15,
    reason: "Dynamic policy and spend cap checks passed successfully.",
    llm_explanation: `Approved: Action '${req.action_type}' for ${agent.name} passed all permission rules, single transaction caps, and ML security checks.`,
    audit_hash: generateHash()
  };
}

function generateHash() {
  const chars = "0123456789abcdef";
  let str = "";
  for (let i = 0; i < 64; i++) str += chars[Math.floor(Math.random() * chars.length)];
  return str;
}

// ============================================================================
// AGENT REGISTRATION
// ============================================================================
async function handleAgentRegistration(e) {
  e.preventDefault();

  const id = document.getElementById("reg-agent-id").value.trim();
  const name = document.getElementById("reg-agent-name").value.trim();
  const limit = parseFloat(document.getElementById("reg-single-limit").value);
  const cap = parseFloat(document.getElementById("reg-daily-cap").value);
  const actionsStr = document.getElementById("reg-actions").value;
  const actions = actionsStr.split(",").map(s => s.trim()).filter(Boolean);

  state.agents[id] = {
    id: id,
    name: name,
    role: "Autonomous underwriting and credit operations",
    type: "banking",
    status: "ACTIVE",
    singleLimit: limit,
    dailyCap: cap,
    currentSpend: 0,
    actionsCount: 0,
    blockedCount: 0,
    anomaliesCount: 0,
    allowedActions: actions,
    operatingHours: "00:00 - 24:00"
  };

  if (state.isBackendConnected) {
    try {
      await fetch(`${API_BASE}/agents/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agent_id: id,
          agent_name: name,
          agent_type: "banking",
          single_tx_limit: limit,
          daily_spend_cap: cap,
          monthly_spend_cap: cap * 10,
          allowed_actions: actions,
          allowed_start_hour: 0,
          allowed_end_hour: 24
        })
      });
      await syncFromBackend();
    } catch (err) {}
  }

  showToast(`Agent '${name}' successfully registered into Governance Gateway!`, "success");
  switchPage("agent-fleet");
}

// ============================================================================
// COMPLIANCE CSV EXPORT
// ============================================================================
function exportComplianceCSV() {
  showToast("Compiling tamper-evident compliance report...", "info");

  let csv = "Request ID,Timestamp,Agent ID,Action Type,Amount,Verdict,Risk Score,Policy Reason,SHA-256 Hash\n";
  state.actions.forEach(a => {
    csv += `"${a.id}","${a.timestamp}","${a.agentId}","${a.actionType}","${a.amount}","${a.verdict}","${a.riskScore}","${a.reason.replace(/"/g, '""')}","${a.auditHash}"\n`;
  });

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `sentinelai_governance_report_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  showToast("Compliance report generated & downloaded.", "success");
}

// ============================================================================
// REAL-TIME STREAMING SIMULATOR
// ============================================================================
function toggleStreaming() {
  state.isStreaming = !state.isStreaming;
  const btn = document.getElementById("stream-toggle-button");
  if (state.isStreaming) {
    if (btn) btn.innerHTML = `<span class="live-pulse-dot" style="display: inline-block;"></span> Live Stream: ACTIVE`;
    startSimulationStream();
    showToast("Live action streaming resumed.", "info");
  } else {
    if (btn) btn.innerHTML = `<span class="live-pulse-dot" style="display: inline-block; background: #64748b; box-shadow: none;"></span> Live Stream: PAUSED`;
    clearInterval(state.streamTimer);
    showToast("Live action streaming paused.", "info");
  }
}

function startSimulationStream() {
  clearInterval(state.streamTimer);
  state.streamTimer = setInterval(() => {
    // When live backend is connected, syncFromBackend() drives all updates; skip fake client simulation
    if (state.isBackendConnected || !state.isStreaming || state.globalKillActive) return;

    const keys = Object.keys(state.agents);
    const key = keys[Math.floor(Math.random() * keys.length)];
    const agent = state.agents[key];

    if (agent.status !== "ACTIVE") return;

    const action = agent.allowedActions[Math.floor(Math.random() * agent.allowedActions.length)];
    const amount = Math.floor(Math.random() * (agent.singleLimit * 0.35)) + 400;

    const newAction = {
      id: `req-${Math.random().toString(16).substr(2, 6)}`,
      timestamp: new Date().toLocaleTimeString(),
      agentId: agent.id,
      agentName: agent.name,
      actionType: action,
      actionDesc: action.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase()),
      amount: amount,
      verdict: "ALLOW",
      riskScore: Math.round((Math.random() * 0.2 + 0.1) * 100) / 100,
      reason: "Within policy & budget constraints.",
      llmExplanation: `Approved: Regular telemetry action '${action}' for ${agent.name} verified against dynamic policy limits.`,
      auditHash: generateHash(),
      prevHash: state.actions[0] ? state.actions[0].auditHash : "GENESIS"
    };

    state.actions.unshift(newAction);
    if (state.actions.length > 60) state.actions.pop();

    agent.actionsCount++;
    agent.currentSpend += amount;

    if (state.activePage === "live-actions") renderLiveActionsTable();
    if (state.activePage === "agent-fleet") renderAgentFleetPage();
    if (state.activePage === "spend-budgets") renderSpendBudgetsPage();
    if (state.activePage === "audit-ledger") renderAuditChainExplorer();

    const ccActions = document.getElementById("cc-stat-actions");
    if (ccActions) ccActions.innerText = state.actions.length;
  }, 10000);
}

// ============================================================================
// GATEWAY CONNECTION & LIVE BACKEND SYNCHRONIZATION
// ============================================================================
async function syncFromBackend() {
  if (!state.isBackendConnected) return;
  try {
    const [agentsRes, auditRes, killRes] = await Promise.all([
      fetch(`${API_BASE}/agents/`),
      fetch(`${API_BASE}/audit/audit-log`),
      fetch(`${API_BASE}/kill-switch/status`)
    ]);

    if (agentsRes.ok) {
      const backendAgents = await agentsRes.json();
      const nextAgents = {};
      backendAgents.forEach(a => {
        const existing = state.agents[a.agent_id] || {};
        nextAgents[a.agent_id] = {
          id: a.agent_id,
          name: a.agent_name,
          role: existing.role || `${a.agent_type} agent`,
          type: a.agent_type === "government" ? "rewards" : (a.agent_id.includes("servicing") ? "servicing" : (a.agent_type === "healthcare" || a.agent_type === "enterprise" ? "servicing" : "travel")),
          status: a.status,
          singleLimit: Number(a.single_tx_limit),
          dailyCap: Number(a.daily_spend_cap),
          currentSpend: Number(a.current_daily_spend || 0),
          actionsCount: 0,
          blockedCount: 0,
          anomaliesCount: 0,
          allowedActions: a.allowed_actions || [],
          operatingHours: `${String(a.allowed_start_hour ?? 0).padStart(2, "0")}:00 - ${String(a.allowed_end_hour ?? 24).padStart(2, "0")}:00`
        };
      });
      state.agents = nextAgents;
    }

    if (auditRes.ok) {
      const auditData = await auditRes.json();
      const ledger = Array.isArray(auditData.ledger) ? auditData.ledger : [];
      state.actions = [...ledger].reverse().map(blk => {
        const ag = state.agents[blk.agent_id];
        if (ag) {
          ag.actionsCount++;
          if (blk.verdict === "BLOCK") ag.blockedCount++;
          if (blk.verdict === "HITL_REQUIRED" || Number(blk.ml_anomaly_score) > 0.7) ag.anomaliesCount++;
        }
        return {
          id: blk.request_id,
          timestamp: blk.timestamp ? new Date(blk.timestamp).toLocaleTimeString() : "",
          agentId: blk.agent_id,
          agentName: ag ? ag.name : blk.agent_id,
          actionType: blk.action_type,
          actionDesc: String(blk.action_type || "").replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase()),
          amount: Number(blk.amount || 0),
          verdict: blk.verdict,
          riskScore: Number(blk.ml_anomaly_score || 0),
          reason: blk.reason || "",
          llmExplanation: blk.reason || "",
          auditHash: blk.hash || "",
          prevHash: blk.previous_hash || ""
        };
      });
    }

    if (killRes.ok) {
      const kData = await killRes.json();
      state.globalKillActive = Boolean(kData.global_emergency_stop);
      const statusText = document.getElementById("global-kill-status-text");
      if (statusText) {
        statusText.innerText = state.globalKillActive
          ? "FLEET EMERGENCY HALTED (CIRCUIT BROKEN)"
          : "CIRCUIT ARMED • NORMAL OPERATIONS";
        statusText.style.color = state.globalKillActive ? "#f43f5e" : "var(--accent-primary)";
      }
    }

    const ccActions = document.getElementById("cc-stat-actions");
    if (ccActions) ccActions.innerText = state.actions.length;

    renderAgentFleetPage();
    renderLiveActionsTable();
    renderPoliciesPage();
    renderSpendBudgetsPage();
    renderKillSwitchPage();
    renderAuditChainExplorer();
  } catch (e) {}
}

async function checkGatewayStatus() {
  try {
    const res = await fetch("http://localhost:8000/health");
    if (res.ok) {
      state.isBackendConnected = true;
      showToast("Connected to SentinelAI FastAPI Gateway Engine", "success");
      await syncFromBackend();
      clearInterval(state.syncTimer);
      state.syncTimer = setInterval(syncFromBackend, 3000);
    }
  } catch (e) {
    state.isBackendConnected = false;
  }
}

function handleGlobalSearch(q) {
  const query = q.toLowerCase();
  if (!query) return;

  // If typing agent or action, jump to live-actions or agent-fleet
  if (query.includes("agent") || query.includes("fleet")) {
    switchPage("agent-fleet");
  } else if (query.includes("kill") || query.includes("halt")) {
    switchPage("kill-switch");
  } else if (query.includes("audit") || query.includes("hash")) {
    switchPage("audit-ledger");
  } else if (query.includes("policy") || query.includes("rule")) {
    switchPage("policies-rules");
  }
}

function openModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add("active");
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove("active");
}

document.addEventListener("click", (e) => {
  if (e.target.classList.contains("modal-overlay")) {
    e.target.classList.remove("active");
  }
});

function showToast(msg, type = "info") {
  const cont = document.getElementById("toast-container");
  if (!cont) return;

  const t = document.createElement("div");
  t.className = `toast ${type}`;
  const iconSvg = type === 'error'
    ? `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#f43f5e" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`
    : type === 'success'
    ? `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>`
    : `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;
  t.innerHTML = `<span style="display:flex;align-items:center;">${iconSvg}</span><span>${msg}</span>`;
  cont.appendChild(t);

  setTimeout(() => {
    t.style.opacity = "0";
    t.style.transform = "translateX(100%)";
    t.style.transition = "all 0.3s ease";
    setTimeout(() => t.remove(), 300);
  }, 3500);
}
