const state = {
  token: localStorage.getItem("nexora_token") || "",
  user: null,
  assetClass: "ALL",
  status: "ALL",
  authMode: "login",
  signals: [],
};

const api = async (path, options = {}) => {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
};

function openModal(id) {
  document.getElementById(id).classList.remove("hidden");
}
function closeModal(id) {
  document.getElementById(id).classList.add("hidden");
}
window.closeModal = closeModal;

function fmtPrice(val, decimals = 2) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return "—";
  return Number(val).toFixed(decimals);
}

function countdownText(expiresAt) {
  if (!expiresAt) return "";
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (diff <= 0) return "Expired";
  const hrs = Math.floor(diff / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  return `${hrs}h ${mins}m left`;
}

async function initAuth() {
  if (!state.token) {
    renderAuthArea();
    return;
  }
  try {
    const data = await api("/api/auth/me");
    state.user = data.user;
  } catch {
    state.token = "";
    localStorage.removeItem("nexora_token");
    state.user = null;
  }
  renderAuthArea();
}

function renderAuthArea() {
  const area = document.getElementById("authArea");
  if (state.user) {
    area.innerHTML = `
      <span class="text-xs text-slate-300 hidden sm:inline">${state.user.email}</span>
      <button id="logoutBtn" class="px-3 py-1.5 text-xs rounded-lg border border-borderline hover:border-slate-500">Logout</button>
    `;
    document.getElementById("logoutBtn").onclick = () => {
      state.token = "";
      state.user = null;
      localStorage.removeItem("nexora_token");
      renderAuthArea();
    };
  } else {
    area.innerHTML = `
      <button id="openLoginBtn" class="px-3 py-1.5 text-xs font-medium rounded-lg border border-borderline hover:border-slate-500">Log In</button>
      <button id="openRegisterBtn" class="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emeraldSignal text-obsidian hover:bg-emerald-400">Register</button>
    `;
    document.getElementById("openLoginBtn").onclick = () => showAuthModal("login");
    document.getElementById("openRegisterBtn").onclick = () => showAuthModal("register");
  }
}

function showAuthModal(mode) {
  state.authMode = mode;
  document.getElementById("authTitle").textContent = mode === "login" ? "Log In" : "Create Account";
  document.getElementById("authError").classList.add("hidden");
  openModal("authModal");
}

async function loadTicker() {
  try {
    const data = await api("/api/ticker");
    const strip = document.getElementById("tickerStrip");
    strip.innerHTML = data.ticker
      .map(
        (t) => `
        <div class="flex items-center gap-1.5 whitespace-nowrap">
          <span class="text-slate-400 font-semibold">${t.symbol}</span>
          <span class="font-mono text-slate-100">${t.price !== null ? fmtPrice(t.price, t.decimals) : "—"}</span>
        </div>`
      )
      .join("");
  } catch {
    // ignore transient ticker failures
  }
}

async function loadStats() {
  try {
    const s = await api("/api/signals/stats");
    document.getElementById("kpiWinRate").textContent = `${s.win_rate}%`;
    document.getElementById("kpiActive").textContent = s.active;
    document.getElementById("kpiWins").textContent = s.wins;
    document.getElementById("kpiAvgRR").textContent = `1:${s.avg_rr}`;
  } catch {
    // ignore
  }
}

async function loadSignals() {
  const params = new URLSearchParams();
  if (state.assetClass !== "ALL") params.set("asset_class", state.assetClass);
  if (state.status !== "ALL") params.set("status", state.status);

  const grid = document.getElementById("signalsGrid");
  try {
    const data = await api(`/api/signals?${params.toString()}`);
    state.signals = data.signals || [];
    if (!state.signals.length) {
      grid.innerHTML = `<div class="col-span-full text-center py-12 text-slate-500 text-sm">No signals match this filter yet. Click "Run AI Auto-Analyze" to scan live markets.</div>`;
      return;
    }

    grid.innerHTML = state.signals.map(renderSignalCard).join("");
    grid.querySelectorAll("[data-open-detail]").forEach((btn) => {
      btn.onclick = () => openSignalDetail(Number(btn.dataset.openDetail));
    });
  } catch (err) {
    grid.innerHTML = `<div class="col-span-full text-center py-12 text-crimsonSignal text-sm">${err.message}</div>`;
  }
}

function renderSignalCard(s) {
  const isBuy = s.signal === "BUY";
  const badgeColor = isBuy ? "bg-emeraldSignal/20 text-emeraldSignal" : "bg-crimsonSignal/20 text-crimsonSignal";
  const d = s.decimals ?? 2;
  const statusColor =
    s.status === "ACTIVE"
      ? "bg-amber-500/20 text-goldAccent"
      : s.status.includes("TP")
      ? "bg-emeraldSignal/20 text-emeraldSignal"
      : "bg-slate-700 text-slate-300";

  return `
    <article class="bg-panel border border-borderline rounded-2xl p-4 flex flex-col gap-3 hover:border-slate-600 transition">
      <div class="flex items-start justify-between">
        <div>
          <div class="flex items-center gap-2">
            <span class="text-base font-bold">${s.symbol}</span>
            <span class="px-2 py-0.5 text-[10px] font-bold rounded ${badgeColor}">${s.signal}</span>
          </div>
          <div class="text-[11px] text-slate-400 mt-0.5">${s.asset_class} • ${s.timeframe} • ${s.entry_type || "MARKET"}</div>
        </div>
        <span class="px-2 py-0.5 text-[10px] font-semibold rounded-full ${statusColor}">${s.status}</span>
      </div>

      <div>
        <div class="flex justify-between text-[11px] text-slate-400 mb-1">
          <span>Confidence</span>
          <span class="font-semibold text-slate-200">${s.confidence_score}%</span>
        </div>
        <div class="w-full h-1.5 bg-obsidian rounded-full overflow-hidden">
          <div class="h-full ${isBuy ? "bg-emeraldSignal" : "bg-crimsonSignal"}" style="width:${s.confidence_score}%"></div>
        </div>
      </div>

      <div class="grid grid-cols-3 gap-2 text-xs bg-obsidian rounded-xl p-2.5 border border-borderline font-mono">
        <div><div class="text-[10px] text-slate-500">ENTRY</div><div>${fmtPrice(s.entry_price, d)}</div></div>
        <div><div class="text-[10px] text-crimsonSignal">SL</div><div>${fmtPrice(s.sl_price, d)}</div></div>
        <div><div class="text-[10px] text-slate-500">R:R</div><div>1:${s.risk_reward_tp1 ?? "—"}</div></div>
        <div><div class="text-[10px] text-emeraldSignal">TP1</div><div>${fmtPrice(s.tp1_price, d)}</div></div>
        <div><div class="text-[10px] text-emeraldSignal">TP2</div><div>${fmtPrice(s.tp2_price, d)}</div></div>
        <div><div class="text-[10px] text-emeraldSignal">TP3</div><div>${fmtPrice(s.tp3_price, d)}</div></div>
      </div>

      <div class="flex items-center justify-between text-[11px] text-slate-400">
        <span>${s.status === "ACTIVE" ? countdownText(s.expires_at) : (s.market_regime || "")}</span>
        <button data-open-detail="${s.id}" class="text-goldAccent font-semibold hover:underline">Chart & Details →</button>
      </div>
    </article>
  `;
}

function openSignalDetail(id) {
  const s = state.signals.find((x) => x.id === id);
  if (!s) return;
  document.getElementById("detailTitle").textContent = `${s.symbol} — ${s.signal} (${s.timeframe})`;
  const factors = (s.confluence_factors || []).map((f) => `<li>${f}</li>`).join("");
  document.getElementById("detailBody").innerHTML = `
    <div class="bg-obsidian border border-borderline rounded-xl p-3">
      <div class="text-xs text-slate-400 uppercase mb-1">Executive Summary</div>
      <p class="text-slate-200">${s.summary || "—"}</p>
    </div>
    <div class="grid md:grid-cols-2 gap-3">
      <div class="bg-obsidian border border-borderline rounded-xl p-3">
        <div class="text-xs text-emeraldSignal uppercase mb-1">Confluence Factors</div>
        <ul class="list-disc list-inside text-slate-300 space-y-1 text-xs">${factors || "<li>None listed</li>"}</ul>
      </div>
      <div class="bg-obsidian border border-borderline rounded-xl p-3 space-y-2">
        <div>
          <div class="text-xs text-crimsonSignal uppercase mb-1">Invalidation Reason</div>
          <p class="text-slate-300 text-xs">${s.invalidation_reason || "—"}</p>
        </div>
        <div class="text-xs text-slate-400 font-mono">MFE: ${s.mfe ?? 0} • MAE: ${s.mae ?? 0}</div>
      </div>
    </div>
  `;

  // Embed TradingView widget
  const container = document.getElementById("tvChartContainer");
  container.innerHTML = "";
  const iframe = document.createElement("iframe");
  iframe.className = "w-full h-full border-0";
  iframe.src = `https://s.tradingview.com/widgetembed/?symbol=${encodeURIComponent(
    s.tv_symbol || s.symbol
  )}&interval=${s.timeframe === "M15" ? "15" : s.timeframe === "H4" ? "240" : "60"}&theme=dark&style=1&locale=en`;
  container.appendChild(iframe);

  openModal("detailModal");
}

// Event Listeners
document.getElementById("authForm").onsubmit = async (e) => {
  e.preventDefault();
  const errEl = document.getElementById("authError");
  errEl.classList.add("hidden");
  try {
    const email = document.getElementById("authEmail").value.trim();
    const password = document.getElementById("authPassword").value;
    const path = state.authMode === "login" ? "/api/auth/login" : "/api/auth/register";
    const data = await api(path, { method: "POST", body: JSON.stringify({ email, password }) });
    state.token = data.token;
    state.user = data.user;
    localStorage.setItem("nexora_token", data.token);
    closeModal("authModal");
    renderAuthArea();
  } catch (err) {
    errEl.textContent = err.message;
    errEl.classList.remove("hidden");
  }
};

document.querySelectorAll("#assetTabs .tab-btn").forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll("#assetTabs .tab-btn").forEach((b) => {
      b.className = "tab-btn px-3 py-1.5 text-xs font-semibold rounded-lg text-slate-300 hover:bg-slate-800";
    });
    btn.className = "tab-btn px-3 py-1.5 text-xs font-semibold rounded-lg bg-emeraldSignal text-obsidian";
    state.assetClass = btn.dataset.asset;
    loadSignals();
  };
});

document.getElementById("statusFilter").onchange = (e) => {
  state.status = e.target.value;
  loadSignals();
};

document.getElementById("openAnalyzeBtn").onclick = () => {
  if (!state.user) {
    showAuthModal("login");
    return;
  }
  document.getElementById("analyzeMsg").classList.add("hidden");
  openModal("analyzeModal");
};

document.getElementById("analyzeForm").onsubmit = async (e) => {
  e.preventDefault();
  const btn = document.getElementById("analyzeSubmitBtn");
  const msg = document.getElementById("analyzeMsg");
  btn.disabled = true;
  btn.textContent = "Analyzing live market…";
  msg.classList.add("hidden");
  try {
    const symbol = document.getElementById("analyzeSymbol").value;
    const timeframe = document.getElementById("analyzeTimeframe").value;
    const data = await api("/api/analyze", { method: "POST", body: JSON.stringify({ symbol, timeframe }) });
    msg.className = "text-xs text-emeraldSignal";
    msg.textContent = `Done: ${data.signal.symbol} → ${data.signal.signal} (${data.signal.confidence_score}% confidence)`;
    await Promise.all([loadStats(), loadSignals()]);
  } catch (err) {
    msg.className = "text-xs text-crimsonSignal";
    msg.textContent = err.message;
  } finally {
    btn.disabled = false;
    btn.textContent = "Analyze Live Market";
  }
};

// Bootstrap
initAuth();
loadTicker();
loadStats();
loadSignals();
setInterval(loadTicker, 30000);
setInterval(() => {
  loadStats();
  loadSignals();
}, 60000);
