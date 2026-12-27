/**
 * NEXORA AI — Cloudflare Worker Backend
 * Full-stack Multi-Asset Signal & Analysis Engine (Gold, Forex, Crypto)
 * Zero external npm dependencies (Web Crypto API + Fetch + Cloudflare D1).
 */

const SYSTEM_PROMPT = `You are NEXORA AI, an institutional-grade quantitative and Smart Money Concepts (SMC) market analyst specializing in Gold (XAUUSD), Forex (EURUSD, GBPUSD, USDJPY, AUDUSD, USDCAD), and Crypto (BTCUSDT, ETHUSDT, SOLUSDT, BNBUSDT).

RULES:
- Analyze the provided live OHLCV candles and server-calculated indicators (EMA 20/50/200, RSI 14, ATR 14) objectively.
- NEVER force a trade or fabricate prices that contradict the current market price and ATR volatility.
- Require "NO_TRADE" if confidence_score < 70, risk_reward_tp1 < 1.5, or market is trapped in mid-range chop.
- Directional logic validation:
  - BUY: sl_price < entry_price < tp1_price < tp2_price < tp3_price
  - SELL: sl_price > entry_price > tp1_price > tp2_price > tp3_price
- For Gold (XAUUSD), use at least 1.2x-1.8x ATR(14) stop-loss buffer.
- Return ONLY a valid raw JSON object (no markdown code blocks, no greetings, no trailing text):
{
  "symbol": "string",
  "asset_class": "GOLD | FOREX | CRYPTO",
  "timeframe": "M15 | H1 | H4",
  "signal": "BUY | SELL | NO_TRADE",
  "confidence_score": 0,
  "market_regime": "TRENDING_BULLISH | TRENDING_BEARISH | RANGING | VOLATILE_CHOP",
  "entry_type": "MARKET | LIMIT | STOP | NONE",
  "entry_price": 0.00,
  "sl_price": 0.00,
  "tp1_price": 0.00,
  "tp2_price": 0.00,
  "tp3_price": 0.00,
  "risk_reward_tp1": 0.00,
  "expires_in_minutes": 120,
  "confluence_factors": ["..."],
  "invalidation_reason": "string",
  "summary": "string"
}`;

const ASSET_MAP = {
  XAUUSD: { asset_class: "GOLD", provider: "twelvedata", tdSymbol: "XAU/USD", decimals: 2, tvSymbol: "OANDA:XAUUSD" },
  EURUSD: { asset_class: "FOREX", provider: "twelvedata", tdSymbol: "EUR/USD", decimals: 5, tvSymbol: "FX:EURUSD" },
  GBPUSD: { asset_class: "FOREX", provider: "twelvedata", tdSymbol: "GBP/USD", decimals: 5, tvSymbol: "FX:GBPUSD" },
  USDJPY: { asset_class: "FOREX", provider: "twelvedata", tdSymbol: "USD/JPY", decimals: 3, tvSymbol: "FX:USDJPY" },
  AUDUSD: { asset_class: "FOREX", provider: "twelvedata", tdSymbol: "AUD/USD", decimals: 5, tvSymbol: "FX:AUDUSD" },
  USDCAD: { asset_class: "FOREX", provider: "twelvedata", tdSymbol: "USD/CAD", decimals: 5, tvSymbol: "FX:USDCAD" },
  BTCUSDT: { asset_class: "CRYPTO", provider: "binance", decimals: 2, tvSymbol: "BINANCE:BTCUSDT" },
  ETHUSDT: { asset_class: "CRYPTO", provider: "binance", decimals: 2, tvSymbol: "BINANCE:ETHUSDT" },
  SOLUSDT: { asset_class: "CRYPTO", provider: "binance", decimals: 2, tvSymbol: "BINANCE:SOLUSDT" },
  BNBUSDT: { asset_class: "CRYPTO", provider: "binance", decimals: 2, tvSymbol: "BINANCE:BNBUSDT" },
};

const TIMEFRAME_MAP = {
  M15: { binance: "15m", twelvedata: "15min", defaultExpireMin: 120 },
  H1: { binance: "1h", twelvedata: "1h", defaultExpireMin: 360 },
  H4: { binance: "4h", twelvedata: "4h", defaultExpireMin: 1440 },
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === "OPTIONS") {
      return corsResponse(null, 204, env);
    }

    try {
      // Auth Routes
      if (path === "/api/auth/register" && request.method === "POST") {
        return await handleRegister(request, env);
      }
      if (path === "/api/auth/login" && request.method === "POST") {
        return await handleLogin(request, env);
      }
      if (path === "/api/auth/me" && request.method === "GET") {
        return await handleMe(request, env);
      }

      // Market & Ticker Routes
      if (path === "/api/ticker" && request.method === "GET") {
        return await handleTicker(env);
      }

      // Signal Routes
      if (path === "/api/signals/stats" && request.method === "GET") {
        return await handleSignalStats(env);
      }
      if (path === "/api/signals" && request.method === "GET") {
        return await handleListSignals(url, env);
      }
      if (path.startsWith("/api/signals/") && request.method === "GET") {
        const id = path.split("/").pop();
        return await handleGetSignal(id, env);
      }

      // AI Analysis Trigger
      if (path === "/api/analyze" && request.method === "POST") {
        return await handleAnalyze(request, env);
      }

      // Fallback: serve static frontend assets
      if (env.ASSETS) {
        return env.ASSETS.fetch(request);
      }

      return jsonResponse({ error: "Not Found" }, 404, env);
    } catch (err) {
      return jsonResponse({ error: err.message || "Internal Server Error" }, 500, env);
    }
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(runScheduledJobs(env));
  },
};

/* =========================================================
 * CORS & RESPONSE HELPERS
 * ======================================================= */
function corsHeaders(env) {
  return {
    "Access-Control-Allow-Origin": env?.ALLOWED_ORIGIN || "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Content-Type": "application/json; charset=utf-8",
  };
}

function corsResponse(body, status, env) {
  return new Response(body, { status, headers: corsHeaders(env) });
}

function jsonResponse(data, status, env) {
  return new Response(JSON.stringify(data), { status, headers: corsHeaders(env) });
}

/* =========================================================
 * CRYPTO: PASSWORD HASHING (PBKDF2/SHA-256) & JWT (HS256)
 * ======================================================= */
function bufToHex(buffer) {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBuf(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
  }
  return bytes;
}

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" },
    keyMaterial,
    256
  );
  return `${bufToHex(salt)}:${bufToHex(bits)}`;
}

async function verifyPassword(password, storedHash) {
  const [saltHex, hashHex] = String(storedHash).split(":");
  if (!saltHex || !hashHex) return false;
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: hexToBuf(saltHex), iterations: 100000, hash: "SHA-256" },
    keyMaterial,
    256
  );
  return bufToHex(bits) === hashHex;
}

function base64UrlEncode(input) {
  const str = typeof input === "string" ? btoa(input) : btoa(String.fromCharCode(...new Uint8Array(input)));
  return str.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlDecode(str) {
  str = str.replace(/-/g, "+").replace(/_/g, "/");
  while (str.length % 4) str += "=";
  return atob(str);
}

async function signJwt(payload, secret) {
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = base64UrlEncode(JSON.stringify(payload));
  const data = `${header}.${body}`;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return `${data}.${base64UrlEncode(sig)}`;
}

async function verifyJwt(token, secret) {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const sigBytes = Uint8Array.from(base64UrlDecode(sig), (c) => c.charCodeAt(0));
    const valid = await crypto.subtle.verify("HMAC", key, sigBytes, new TextEncoder().encode(`${header}.${body}`));
    if (!valid) return null;
    const payload = JSON.parse(base64UrlDecode(body));
    if (payload.exp && Date.now() / 1000 > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

async function getAuthUser(request, env) {
  const auth = request.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  const token = auth.slice(7);
  if (!env.JWT_SECRET) return null;
  return await verifyJwt(token, env.JWT_SECRET);
}

/* =========================================================
 * AUTH HANDLERS
 * ======================================================= */
async function handleRegister(request, env) {
  const { email, password } = await request.json();
  if (!email || !password || password.length < 6) {
    return jsonResponse({ error: "Valid email and password (min 6 chars) required." }, 400, env);
  }
  const normalized = email.trim().toLowerCase();
  const existing = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(normalized).first();
  if (existing) {
    return jsonResponse({ error: "Account already exists." }, 409, env);
  }

  const hash = await hashPassword(password);
  const res = await env.DB.prepare(
    "INSERT INTO users (email, password_hash, role, plan) VALUES (?, ?, 'user', 'free')"
  )
    .bind(normalized, hash)
    .run();

  const user = { id: res.meta.last_row_id, email: normalized, role: "user", plan: "free" };
  const token = await signJwt({ ...user, exp: Math.floor(Date.now() / 1000) + 86400 * 7 }, env.JWT_SECRET);
  return jsonResponse({ token, user }, 201, env);
}

async function handleLogin(request, env) {
  const { email, password } = await request.json();
  if (!email || !password) {
    return jsonResponse({ error: "Email and password required." }, 400, env);
  }
  const normalized = email.trim().toLowerCase();
  const row = await env.DB.prepare(
    "SELECT id, email, password_hash, role, plan FROM users WHERE email = ?"
  )
    .bind(normalized)
    .first();

  if (!row || !(await verifyPassword(password, row.password_hash))) {
    return jsonResponse({ error: "Invalid email or password." }, 401, env);
  }

  const user = { id: row.id, email: row.email, role: row.role, plan: row.plan };
  const token = await signJwt({ ...user, exp: Math.floor(Date.now() / 1000) + 86400 * 7 }, env.JWT_SECRET);
  return jsonResponse({ token, user }, 200, env);
}

async function handleMe(request, env) {
  const payload = await getAuthUser(request, env);
  if (!payload) return jsonResponse({ error: "Unauthorized" }, 401, env);
  const user = await env.DB.prepare(
    "SELECT id, email, role, plan, created_at FROM users WHERE id = ?"
  )
    .bind(payload.id)
    .first();
  if (!user) return jsonResponse({ error: "User not found" }, 404, env);
  return jsonResponse({ user }, 200, env);
}

/* =========================================================
 * LIVE MARKET FEEDS (BINANCE + TWELVE DATA)
 * ======================================================= */
async function fetchCandles(symbol, timeframe, env, limit = 220) {
  const meta = ASSET_MAP[symbol];
  const tf = TIMEFRAME_MAP[timeframe];
  if (!meta || !tf) throw new Error(`Unsupported symbol (${symbol}) or timeframe (${timeframe})`);

  if (meta.provider === "binance") {
    const res = await fetch(
      `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${tf.binance}&limit=${limit}`
    );
    if (!res.ok) throw new Error(`Binance API error: ${res.status}`);
    const data = await res.json();
    return data.map((k) => ({
      t: new Date(k[0]).toISOString(),
      o: parseFloat(k[1]),
      h: parseFloat(k[2]),
      l: parseFloat(k[3]),
      c: parseFloat(k[4]),
      v: parseFloat(k[5]),
    }));
  }

  // Twelve Data for Gold & Forex
  if (!env.MARKET_API_KEY) {
    throw new Error("MARKET_API_KEY secret is not configured for Gold/Forex live data.");
  }
  const url = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(
    meta.tdSymbol
  )}&interval=${tf.twelvedata}&outputsize=${limit}&apikey=${env.MARKET_API_KEY}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Twelve Data API error: ${res.status}`);
  const json = await res.json();
  if (json.status === "error" || !Array.isArray(json.values)) {
    throw new Error(json.message || "Invalid Twelve Data response");
  }
  return json.values
    .slice()
    .reverse()
    .map((k) => ({
      t: k.datetime,
      o: parseFloat(k.open),
      h: parseFloat(k.high),
      l: parseFloat(k.low),
      c: parseFloat(k.close),
      v: parseFloat(k.volume || 0),
    }));
}

async function fetchLatestPrice(symbol, env) {
  const meta = ASSET_MAP[symbol];
  if (!meta) return null;
  if (meta.provider === "binance") {
    const res = await fetch(`https://api.binance.com/api/v3/ticker/price?symbol=${symbol}`);
    if (!res.ok) return null;
    const data = await res.json();
    return parseFloat(data.price);
  }
  if (!env.MARKET_API_KEY) return null;
  const res = await fetch(
    `https://api.twelvedata.com/price?symbol=${encodeURIComponent(meta.tdSymbol)}&apikey=${env.MARKET_API_KEY}`
  );
  if (!res.ok) return null;
  const data = await res.json();
  return data.price ? parseFloat(data.price) : null;
}

async function handleTicker(env) {
  const symbols = ["XAUUSD", "EURUSD", "BTCUSDT", "ETHUSDT"];
  const results = await Promise.all(
    symbols.map(async (symbol) => {
      try {
        const price = await fetchLatestPrice(symbol, env);
        return { symbol, price, decimals: ASSET_MAP[symbol].decimals };
      } catch {
        return { symbol, price: null, decimals: ASSET_MAP[symbol].decimals };
      }
    })
  );
  return jsonResponse({ ticker: results, updated_at: new Date().toISOString() }, 200, env);
}

/* =========================================================
 * TECHNICAL INDICATOR MATH (SERVER-SIDE)
 * ======================================================= */
function calcEMA(closes, period) {
  if (closes.length < period) return null;
  const k = 2 / (period + 1);
  let ema = closes.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < closes.length; i++) {
    ema = closes[i] * k + ema * (1 - k);
  }
  return ema;
}

function calcRSI(closes, period = 14) {
  if (closes.length < period + 1) return null;
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;
  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    avgGain = (avgGain * (period - 1) + (diff > 0 ? diff : 0)) / period;
    avgLoss = (avgLoss * (period - 1) + (diff < 0 ? -diff : 0)) / period;
  }
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

function calcATR(candles, period = 14) {
  if (candles.length < period + 1) return null;
  const trs = [];
  for (let i = 1; i < candles.length; i++) {
    const h = candles[i].h;
    const l = candles[i].l;
    const pc = candles[i - 1].c;
    trs.push(Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc)));
  }
  let atr = trs.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < trs.length; i++) {
    atr = (atr * (period - 1) + trs[i]) / period;
  }
  return atr;
}

function findSwingLevels(candles, currentPrice) {
  const recent = candles.slice(-60);
  const supports = [];
  const resistances = [];
  for (let i = 2; i < recent.length - 2; i++) {
    const c = recent[i];
    if (c.l < recent[i - 1].l && c.l < recent[i - 2].l && c.l < recent[i + 1].l && c.l < recent[i + 2].l) {
      if (c.l < currentPrice) supports.push(c.l);
    }
    if (c.h > recent[i - 1].h && c.h > recent[i - 2].h && c.h > recent[i + 1].h && c.h > recent[i + 2].h) {
      if (c.h > currentPrice) resistances.push(c.h);
    }
  }
  return {
    support_levels: supports.sort((a, b) => b - a).slice(0, 3),
    resistance_levels: resistances.sort((a, b) => a - b).slice(0, 3),
  };
}

/* =========================================================
 * AI ENGINE CALLER (GEMINI / OPENAI)
 * ======================================================= */
async function callAIAnalyzer(userPayload, env) {
  if (!env.AI_API_KEY) throw new Error("AI_API_KEY secret is not configured.");
  const provider = (env.AI_PROVIDER || "gemini").toLowerCase();
  const model = env.AI_MODEL || (provider === "openai" ? "gpt-4o-mini" : "gemini-2.5-flash");

  let rawText = "";

  if (provider === "openai") {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.AI_API_KEY}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.15,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userPayload },
        ],
      }),
    });
    if (!res.ok) throw new Error(`OpenAI API error: ${res.status} ${await res.text()}`);
    const data = await res.json();
    rawText = data.choices?.[0]?.message?.content || "";
  } else {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${env.AI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: [{ role: "user", parts: [{ text: userPayload }] }],
          generationConfig: {
            temperature: 0.15,
            responseMimeType: "application/json",
          },
        }),
      }
    );
    if (!res.ok) throw new Error(`Gemini API error: ${res.status} ${await res.text()}`);
    const data = await res.json();
    rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
  }

  const cleaned = rawText.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
  return JSON.parse(cleaned);
}

/* =========================================================
 * CORE ANALYSIS & VALIDATION PIPELINE
 * ======================================================= */
async function runAnalysisForSymbol(symbol, timeframe, env) {
  const sym = symbol.toUpperCase();
  const tf = timeframe.toUpperCase();
  const meta = ASSET_MAP[sym];
  if (!meta) throw new Error(`Unsupported symbol: ${sym}`);
  if (!TIMEFRAME_MAP[tf]) throw new Error(`Unsupported timeframe: ${tf}`);

  const candles = await fetchCandles(sym, tf, env, 220);
  if (candles.length < 50) throw new Error("Insufficient candle history returned from feed.");

  const closes = candles.map((c) => c.c);
  const currentPrice = closes[closes.length - 1];
  const ema20 = calcEMA(closes, 20);
  const ema50 = calcEMA(closes, 50);
  const ema200 = calcEMA(closes, 200);
  const rsi14 = calcRSI(closes, 14);
  const atr14 = calcATR(candles, 14);
  const { support_levels, resistance_levels } = findSwingLevels(candles, currentPrice);
  const d = meta.decimals;

  // Save snapshot
  await env.DB.prepare(
    `INSERT INTO market_snapshots (symbol, timeframe, last_price, atr_14, rsi_14, updated_at)
     VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(symbol, timeframe) DO UPDATE SET
     last_price = excluded.last_price, atr_14 = excluded.atr_14, rsi_14 = excluded.rsi_14, updated_at = CURRENT_TIMESTAMP`
  )
    .bind(sym, tf, currentPrice, atr14, rsi14)
    .run();

  const last20 = candles.slice(-20).map((c) => ({
    t: c.t,
    o: Number(c.o.toFixed(d)),
    h: Number(c.h.toFixed(d)),
    l: Number(c.l.toFixed(d)),
    c: Number(c.c.toFixed(d)),
    v: Number(c.v.toFixed(2)),
  }));

  const payload = `LIVE MARKET INPUT DATA:
- Symbol: ${sym}
- Asset Class: ${meta.asset_class}
- Timeframe: ${tf}
- Current Price: ${currentPrice.toFixed(d)}
- Current UTC Time: ${new Date().toISOString()}
- ATR (14): ${atr14 ? atr14.toFixed(d) : "N/A"}
- RSI (14): ${rsi14 ? rsi14.toFixed(2) : "N/A"}
- EMA 20: ${ema20 ? ema20.toFixed(d) : "N/A"}
- EMA 50: ${ema50 ? ema50.toFixed(d) : "N/A"}
- EMA 200: ${ema200 ? ema200.toFixed(d) : "N/A"}
- Key Support Levels: ${JSON.stringify(support_levels.map((v) => Number(v.toFixed(d))))}
- Key Resistance Levels: ${JSON.stringify(resistance_levels.map((v) => Number(v.toFixed(d))))}
- Recent 20 Candles (OHLCV, oldest to newest):
${JSON.stringify(last20)}`;

  const ai = await callAIAnalyzer(payload, env);

  // Strict server-side validation
  let signal = ["BUY", "SELL", "NO_TRADE"].includes(ai.signal) ? ai.signal : "NO_TRADE";
  const confidence = Math.max(0, Math.min(100, Math.round(Number(ai.confidence_score || 0))));
  let entry = Number(ai.entry_price);
  let sl = Number(ai.sl_price);
  let tp1 = Number(ai.tp1_price);
  let tp2 = Number(ai.tp2_price);
  let tp3 = Number(ai.tp3_price);
  let rr1 = 0;

  if (signal === "BUY") {
    const validOrder = sl < entry && entry < tp1 && tp1 < tp2 && tp2 < tp3;
    const risk = entry - sl;
    rr1 = risk > 0 ? (tp1 - entry) / risk : 0;
    if (!validOrder || confidence < 70 || rr1 < 1.5) signal = "NO_TRADE";
  } else if (signal === "SELL") {
    const validOrder = sl > entry && entry > tp1 && tp1 > tp2 && tp2 > tp3;
    const risk = sl - entry;
    rr1 = risk > 0 ? (entry - tp1) / risk : 0;
    if (!validOrder || confidence < 70 || rr1 < 1.5) signal = "NO_TRADE";
  }

  const isTrade = signal === "BUY" || signal === "SELL";
  const expireMin = Number(ai.expires_in_minutes) || TIMEFRAME_MAP[tf].defaultExpireMin;
  const expiresAt = isTrade ? new Date(Date.now() + expireMin * 60000).toISOString() : null;
  const status = isTrade ? "ACTIVE" : "SKIPPED";

  const result = await env.DB.prepare(
    `INSERT INTO signals (
      symbol, asset_class, timeframe, signal, confidence_score, market_regime,
      entry_type, entry_price, sl_price, tp1_price, tp2_price, tp3_price,
      risk_reward_tp1, status, confluence_json, invalidation_reason, summary, expires_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      sym,
      meta.asset_class,
      tf,
      signal,
      confidence,
      ai.market_regime || "VOLATILE_CHOP",
      isTrade ? ai.entry_type || "MARKET" : "NONE",
      isTrade ? Number(entry.toFixed(d)) : null,
      isTrade ? Number(sl.toFixed(d)) : null,
      isTrade ? Number(tp1.toFixed(d)) : null,
      isTrade ? Number(tp2.toFixed(d)) : null,
      isTrade ? Number(tp3.toFixed(d)) : null,
      isTrade ? Number(rr1.toFixed(2)) : null,
      status,
      JSON.stringify(Array.isArray(ai.confluence_factors) ? ai.confluence_factors : []),
      ai.invalidation_reason || "",
      ai.summary || "",
      expiresAt
    )
    .run();

  return await env.DB.prepare("SELECT * FROM signals WHERE id = ?").bind(result.meta.last_row_id).first();
}

/* =========================================================
 * SIGNAL ROUTE HANDLERS
 * ======================================================= */
async function handleListSignals(url, env) {
  const assetClass = url.searchParams.get("asset_class");
  const symbol = url.searchParams.get("symbol");
  const status = url.searchParams.get("status");
  const includeSkipped = url.searchParams.get("include_skipped") === "true";
  const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get("limit") || "50", 10)));

  const clauses = [];
  const binds = [];

  if (!includeSkipped) {
    clauses.push("signal != 'NO_TRADE'");
  }
  if (assetClass && assetClass !== "ALL") {
    clauses.push("asset_class = ?");
    binds.push(assetClass.toUpperCase());
  }
  if (symbol) {
    clauses.push("symbol = ?");
    binds.push(symbol.toUpperCase());
  }
  if (status && status !== "ALL") {
    if (status === "HIT_TP") {
      clauses.push("status IN ('TP1_HIT', 'TP2_HIT', 'TP3_HIT')");
    } else {
      clauses.push("status = ?");
      binds.push(status.toUpperCase());
    }
  }

  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const sql = `SELECT * FROM signals ${where} ORDER BY created_at DESC LIMIT ?`;
  binds.push(limit);

  const { results } = await env.DB.prepare(sql).bind(...binds).all();
  return jsonResponse({ signals: results.map(formatSignalRow) }, 200, env);
}

async function handleGetSignal(id, env) {
  const row = await env.DB.prepare("SELECT * FROM signals WHERE id = ?").bind(Number(id)).first();
  if (!row) return jsonResponse({ error: "Signal not found" }, 404, env);
  return jsonResponse({ signal: formatSignalRow(row) }, 200, env);
}

async function handleSignalStats(env) {
  const overall = await env.DB.prepare(`
    SELECT
      COUNT(*) as total,
      SUM(CASE WHEN status = 'ACTIVE' THEN 1 ELSE 0 END) as active,
      SUM(CASE WHEN status IN ('TP1_HIT','TP2_HIT','TP3_HIT') THEN 1 ELSE 0 END) as wins,
      SUM(CASE WHEN status = 'SL_HIT' THEN 1 ELSE 0 END) as losses,
      AVG(risk_reward_tp1) as avg_rr
    FROM signals
    WHERE signal != 'NO_TRADE'
  `).first();

  const closed = (overall.wins || 0) + (overall.losses || 0);
  const winRate = closed > 0 ? ((overall.wins || 0) / closed) * 100 : 0;

  const { results: byAsset } = await env.DB.prepare(`
    SELECT
      asset_class,
      COUNT(*) as total,
      SUM(CASE WHEN status IN ('TP1_HIT','TP2_HIT','TP3_HIT') THEN 1 ELSE 0 END) as wins,
      SUM(CASE WHEN status = 'SL_HIT' THEN 1 ELSE 0 END) as losses
    FROM signals
    WHERE signal != 'NO_TRADE'
    GROUP BY asset_class
  `).all();

  return jsonResponse(
    {
      total: overall.total || 0,
      active: overall.active || 0,
      wins: overall.wins || 0,
      losses: overall.losses || 0,
      win_rate: Number(winRate.toFixed(1)),
      avg_rr: Number((overall.avg_rr || 0).toFixed(2)),
      by_asset: byAsset,
    },
    200,
    env
  );
}

async function handleAnalyze(request, env) {
  const user = await getAuthUser(request, env);
  if (!user) {
    return jsonResponse({ error: "Please log in to run live AI analysis." }, 401, env);
  }
  const { symbol, timeframe } = await request.json();
  if (!symbol || !timeframe) {
    return jsonResponse({ error: "symbol and timeframe are required." }, 400, env);
  }
  const saved = await runAnalysisForSymbol(symbol, timeframe, env);
  return jsonResponse({ signal: formatSignalRow(saved) }, 201, env);
}

function formatSignalRow(row) {
  let confluence = [];
  try {
    confluence = JSON.parse(row.confluence_json || "[]");
  } catch {
    confluence = [];
  }
  const meta = ASSET_MAP[row.symbol] || { tvSymbol: row.symbol, decimals: 2 };
  return {
    ...row,
    confluence_factors: confluence,
    tv_symbol: meta.tvSymbol,
    decimals: meta.decimals,
  };
}

/* =========================================================
 * SCHEDULED CRON: TRACK ACTIVE SIGNALS & AUTO-SCAN
 * ======================================================= */
async function runScheduledJobs(env) {
  // 1. Evaluate all ACTIVE signals against latest live prices
  const { results: active } = await env.DB.prepare(
    "SELECT * FROM signals WHERE status = 'ACTIVE'"
  ).all();

  const priceCache = {};
  const now = Date.now();

  for (const s of active) {
    if (priceCache[s.symbol] === undefined) {
      priceCache[s.symbol] = await fetchLatestPrice(s.symbol, env);
    }
    const price = priceCache[s.symbol];
    if (!price) continue;

    const isBuy = s.signal === "BUY";
    const excursion = isBuy ? price - s.entry_price : s.entry_price - price;
    const mfe = Math.max(s.mfe || 0, excursion > 0 ? excursion : 0);
    const mae = Math.max(s.mae || 0, excursion < 0 ? Math.abs(excursion) : 0);

    let newStatus = "ACTIVE";
    if (isBuy) {
      if (price <= s.sl_price) newStatus = "SL_HIT";
      else if (price >= s.tp3_price) newStatus = "TP3_HIT";
      else if (price >= s.tp2_price) newStatus = "TP2_HIT";
      else if (price >= s.tp1_price) newStatus = "TP1_HIT";
    } else {
      if (price >= s.sl_price) newStatus = "SL_HIT";
      else if (price <= s.tp3_price) newStatus = "TP3_HIT";
      else if (price <= s.tp2_price) newStatus = "TP2_HIT";
      else if (price <= s.tp1_price) newStatus = "TP1_HIT";
    }

    if (newStatus === "ACTIVE" && s.expires_at && now > new Date(s.expires_at).getTime()) {
      newStatus = "EXPIRED";
    }

    const closedAt = newStatus !== "ACTIVE" ? new Date().toISOString() : null;
    await env.DB.prepare(
      "UPDATE signals SET status = ?, mfe = ?, mae = ?, closed_at = COALESCE(?, closed_at) WHERE id = ?"
    )
      .bind(newStatus, Number(mfe.toFixed(5)), Number(mae.toFixed(5)), closedAt, s.id)
      .run();
  }

  // 2. Optional automated watchlist scan
  if (env.AUTO_SCAN_ENABLED === "true" && env.AI_API_KEY) {
    const watchlist = (env.WATCHLIST || "BTCUSDT,ETHUSDT").split(",").map((x) => x.trim()).filter(Boolean);
    // Rotate 1 symbol per cron tick to stay well within Worker/API limits
    const idx = Math.floor(Date.now() / (15 * 60000)) % watchlist.length;
    const sym = watchlist[idx];
    try {
      await runAnalysisForSymbol(sym, "H1", env);
    } catch (e) {
      console.error(`Cron scan failed for ${sym}:`, e.message);
    }
  }
}
