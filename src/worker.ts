export interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  SESSION_SECRET: string;
  OWNER_KEY_HASH: string;
  TWELVEDATA_API_KEY?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  LIVE_EXECUTION_ENABLED?: string;
}

interface Candle {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
}

// ============================================================================
// SECURITY & CRYPTO HELPERS (Web Crypto API)
// ============================================================================
const enc = new TextEncoder();

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', enc.encode(input));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function hashPassword(password: string, saltHex?: string): Promise<string> {
  const salt = saltHex
    ? Uint8Array.from(saltHex.match(/.{2}/g)!.map((h) => parseInt(h, 16)))
    : crypto.getRandomValues(new Uint8Array(16));
  const keyMat = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100_000 },
    keyMat,
    256
  );
  const sHex = Array.from(salt, (b) => b.toString(16).padStart(2, '0')).join('');
  const hHex = Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, '0')).join('');
  return `${sHex}:${hHex}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [saltHex] = stored.split(':');
  if (!saltHex) return false;
  return (await hashPassword(password, saltHex)) === stored;
}

function getCookie(req: Request, name: string): string | null {
  const header = req.headers.get('Cookie') || '';
  const match = header.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
}

async function auditLog(env: Env, actorId: string | null, action: string, targetType: string, targetId: string | null, meta: object = {}) {
  await env.DB.prepare(
    'INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  )
    .bind(actorId, action, targetType, targetId, JSON.stringify(meta), new Date().toISOString())
    .run();
}

async function getSessionUser(req: Request, env: Env) {
  const rawToken = getCookie(req, 'nexora_session');
  if (!rawToken) return null;
  const tokenHash = await sha256Hex(rawToken);
  const row = await env.DB.prepare(
    `SELECT u.id, u.email, u.username, u.role, u.plan, u.status, s.expires_at
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?`
  )
    .bind(tokenHash)
    .first<{ id: string; email: string; username: string; role: 'user' | 'owner'; plan: string; status: string; expires_at: string }>();

  if (!row || new Date(row.expires_at).getTime() < Date.now() || row.status !== 'active') return null;
  return row;
}

async function createSessionCookie(env: Env, userId: string): Promise<string> {
  const rawToken = crypto.randomUUID() + '.' + crypto.randomUUID();
  const tokenHash = await sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + 7 * 86400_000).toISOString();
  await env.DB.prepare('INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), userId, tokenHash, expiresAt, new Date().toISOString())
    .run();
  return `nexora_session=${encodeURIComponent(rawToken)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${7 * 86400}`;
}

async function sendTelegramAlert(env: Env, text: string) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return;
  await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text, parse_mode: 'HTML' }),
  }).catch(() => {});
}

// ============================================================================
// REAL OHLC MARKET DATA & TECHNICAL INDICATOR ENGINE
// ============================================================================
function ema(values: number[], period: number): number[] {
  const k = 2 / (period + 1);
  const out: number[] = [values[0]];
  for (let i = 1; i < values.length; i++) {
    out.push(values[i] * k + out[i - 1] * (1 - k));
  }
  return out;
}

function rsi(values: number[], period = 14): number | null {
  if (values.length <= period) return null;
  let gains = 0;
  let losses = 0;
  for (let i = values.length - period; i < values.length; i++) {
    const diff = values[i] - values[i - 1];
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  if (losses === 0) return 100;
  const rs = gains / losses;
  return 100 - 100 / (1 + rs);
}

async function fetchCandles(symbol: string, timeframe: string, env: Env): Promise<{ available: boolean; source?: string; candles: Candle[]; reason?: string }> {
  const clean = symbol.toUpperCase().replace(/[^A-Z0-9]/g, '');

  // Public Coinbase OHLC for BTCUSD (no API key needed)
  if (clean === 'BTCUSD') {
    const granMap: Record<string, number> = { M15: 900, H1: 3600, H4: 21600, D1: 86400 };
    const gran = granMap[timeframe] ?? 3600;
    const res = await fetch(`https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=${gran}`, {
      headers: { 'User-Agent': 'NEXORA/2.7' },
    });
    if (!res.ok) return { available: false, candles: [], reason: 'UPSTREAM_ERROR' };
    const raw = (await res.json()) as number[][];
    const candles: Candle[] = raw
      .slice(0, 100)
      .reverse()
      .map((c) => ({
        time: new Date(c[0] * 1000).toISOString(),
        low: c[1],
        high: c[2],
        open: c[3],
        close: c[4],
      }));
    return { available: candles.length >= 50, source: 'coinbase-ohlc', candles };
  }

  // Gold / FX / Indices via Twelve Data
  if (!env.TWELVEDATA_API_KEY) {
    return { available: false, candles: [], reason: 'TWELVEDATA_API_KEY_NOT_SET' };
  }
  const intMap: Record<string, string> = { M15: '15min', H1: '1h', H4: '4h', D1: '1day' };
  const tdSym = clean === 'XAUUSD' ? 'XAU/USD' : clean === 'EURUSD' ? 'EUR/USD' : clean;
  const url = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(tdSym)}&interval=${intMap[timeframe] ?? '1h'}&outputsize=100&apikey=${encodeURIComponent(env.TWELVEDATA_API_KEY)}`;
  const res = await fetch(url);
  if (!res.ok) return { available: false, candles: [], reason: 'UPSTREAM_ERROR' };
  const data = (await res.json()) as { values?: Array<{ datetime: string; open: string; high: string; low: string; close: string }> };
  if (!data.values || data.values.length < 50) return { available: false, candles: [], reason: 'INSUFFICIENT_CANDLES' };

  const candles: Candle[] = data.values
    .reverse()
    .map((v) => ({ time: v.datetime, open: Number(v.open), high: Number(v.high), low: Number(v.low), close: Number(v.close) }));
  return { available: true, source: 'twelvedata', candles };
}

function analyzeSignal(symbol: string, timeframe: string, candles: Candle[]) {
  const closes = candles.map((c) => c.close);
  const last = candles[candles.length - 1];
  const ema20 = ema(closes, 20);
  const ema50 = ema(closes, 50);
  const e20 = ema20[ema20.length - 1];
  const e50 = ema50[ema50.length - 1];
  const rsi14 = rsi(closes, 14) ?? 50;

  // ATR-like recent range for SL/TP sizing
  const recentRanges = candles.slice(-14).map((c) => c.high - c.low);
  const avgRange = recentRanges.reduce((a, b) => a + b, 0) / recentRanges.length;

  let direction: 'BUY' | 'SELL' | 'WAIT' = 'WAIT';
  let confidence: number | null = null;
  let entry: number | null = null;
  let stopLoss: number | null = null;
  let takeProfit: number | null = null;
  let riskReward: string | null = null;
  let rationale = `EMA20 (${e20.toFixed(2)}) vs EMA50 (${e50.toFixed(2)}), RSI14 (${rsi14.toFixed(1)}): No aligned setup.`;

  if (e20 > e50 && rsi14 > 52 && rsi14 < 72) {
    direction = 'BUY';
    entry = Number(last.close.toFixed(2));
    stopLoss = Number((entry - avgRange * 1.5).toFixed(2));
    takeProfit = Number((entry + avgRange * 3.0).toFixed(2));
    confidence = Math.min(88, Math.round(62 + (rsi14 - 50)));
    riskReward = '1:2.0';
    rationale = `Bullish alignment: EMA20 above EMA50 with RSI14 momentum at ${rsi14.toFixed(1)}.`;
  } else if (e20 < e50 && rsi14 < 48 && rsi14 > 28) {
    direction = 'SELL';
    entry = Number(last.close.toFixed(2));
    stopLoss = Number((entry + avgRange * 1.5).toFixed(2));
    takeProfit = Number((entry - avgRange * 3.0).toFixed(2));
    confidence = Math.min(88, Math.round(62 + (50 - rsi14)));
    riskReward = '1:2.0';
    rationale = `Bearish alignment: EMA20 below EMA50 with RSI14 momentum at ${rsi14.toFixed(1)}.`;
  }

  return {
    direction,
    entry: entry !== null ? String(entry) : null,
    stopLoss: stopLoss !== null ? String(stopLoss) : null,
    takeProfit: takeProfit !== null ? String(takeProfit) : null,
    confidence: confidence !== null ? `${confidence}%` : null,
    market: symbol.toUpperCase(),
    timeframe,
    riskReward,
    rationale,
    timestamp: last.time,
  };
}

// ============================================================================
// MAIN WORKER ROUTER
// ============================================================================
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const { pathname } = url;

    if (pathname === '/api/health') {
      return json({
        ok: true,
        d1Connected: Boolean(env.DB),
        marketKeyConfigured: Boolean(env.TWELVEDATA_API_KEY),
        telegramConfigured: Boolean(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID),
        liveExecutionEnabled: env.LIVE_EXECUTION_ENABLED === 'true',
      });
    }

    // --- AUTH: REGISTER ---
    if (pathname === '/api/auth/register' && req.method === 'POST') {
      const { email, username, password } = (await req.json().catch(() => ({}))) as { email?: string; username?: string; password?: string };
      if (!email || !username || !password || password.length < 8) {
        return json({ error: 'INVALID_INPUT' }, 400);
      }
      const id = crypto.randomUUID();
      const pwHash = await hashPassword(password);
      try {
        await env.DB.prepare(
          'INSERT INTO users (id, email, username, password_hash, role, plan, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        )
          .bind(id, email.toLowerCase(), username.trim(), pwHash, 'user', 'free', 'active', new Date().toISOString())
          .run();
      } catch {
        return json({ error: 'USER_EXISTS' }, 409);
      }
      const cookie = await createSessionCookie(env, id);
      await auditLog(env, id, 'USER_REGISTER', 'user', id, { email });
      return json({ user: { id, email, username, role: 'user', plan: 'free' } }, 201, { 'Set-Cookie': cookie });
    }

    // --- AUTH: LOGIN ---
    if (pathname === '/api/auth/login' && req.method === 'POST') {
      const { identifier, password } = (await req.json().catch(() => ({}))) as { identifier?: string; password?: string };
      if (!identifier || !password) return json({ error: 'INVALID_INPUT' }, 400);

      const user = await env.DB.prepare(
        'SELECT id, email, username, password_hash, role, plan, status FROM users WHERE email = ? OR username = ?'
      )
        .bind(identifier.toLowerCase(), identifier.trim())
        .first<{ id: string; email: string; username: string; password_hash: string; role: 'user' | 'owner'; plan: string; status: string }>();

      if (!user || user.status !== 'active' || !(await verifyPassword(password, user.password_hash))) {
        return json({ error: 'INVALID_CREDENTIALS' }, 401);
      }
      const cookie = await createSessionCookie(env, user.id);
      await auditLog(env, user.id, 'USER_LOGIN', 'user', user.id);
      return json({ user: { id: user.id, email: user.email, username: user.username, role: user.role, plan: user.plan } }, 200, { 'Set-Cookie': cookie });
    }

    // --- AUTH: OWNER LOGIN ---
    if (pathname === '/api/auth/owner-login' && req.method === 'POST') {
      if (!env.OWNER_KEY_HASH) return json({ error: 'OWNER_KEY_NOT_PROVISIONED' }, 503);
      const { ownerKey } = (await req.json().catch(() => ({}))) as { ownerKey?: string };
      if ((await sha256Hex(ownerKey ?? '')) !== env.OWNER_KEY_HASH) {
        return json({ error: 'INVALID_OWNER_KEY' }, 401);
      }
      let owner = await env.DB.prepare('SELECT id, email, username, role, plan FROM users WHERE role = ? LIMIT 1')
        .bind('owner')
        .first<{ id: string; email: string; username: string; role: 'owner'; plan: string }>();

      if (!owner) {
        const oid = crypto.randomUUID();
        const pwHash = await hashPassword(crypto.randomUUID());
        await env.DB.prepare('INSERT INTO users (id, email, username, password_hash, role, plan, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
          .bind(oid, 'owner@nexora.local', 'owner', pwHash, 'owner', 'enterprise', 'active', new Date().toISOString())
          .run();
        owner = { id: oid, email: 'owner@nexora.local', username: 'owner', role: 'owner', plan: 'enterprise' };
      }

      const cookie = await createSessionCookie(env, owner.id);
      await auditLog(env, owner.id, 'OWNER_LOGIN', 'user', owner.id);
      return json({ user: owner }, 200, { 'Set-Cookie': cookie });
    }

    // --- AUTH: ME / LOGOUT ---
    if (pathname === '/api/auth/me') {
      const user = await getSessionUser(req, env);
      return user ? json({ user }) : json({ user: null }, 401);
    }

    if (pathname === '/api/auth/logout' && req.method === 'POST') {
      const raw = getCookie(req, 'nexora_session');
      if (raw) {
        await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256Hex(raw)).run();
      }
      return json({ ok: true }, 200, { 'Set-Cookie': 'nexora_session=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0' });
    }

    // --- MARKET & REAL AI SIGNAL ---
    if (pathname === '/api/market/quote') {
      const symbol = url.searchParams.get('symbol') ?? 'BTCUSD';
      const timeframe = url.searchParams.get('timeframe') ?? 'H1';
      const feed = await fetchCandles(symbol, timeframe, env);
      if (!feed.available) return json({ available: false, symbol, reason: feed.reason });
      const last = feed.candles[feed.candles.length - 1];
      return json({ available: true, symbol, source: feed.source, price: last.close, timestamp: last.time, candles: feed.candles });
    }

    if (pathname === '/api/signals/latest') {
      const symbol = url.searchParams.get('symbol') ?? 'BTCUSD';
      const timeframe = url.searchParams.get('timeframe') ?? 'H1';
      const feed = await fetchCandles(symbol, timeframe, env);
      if (!feed.available) {
        return json({
          direction: 'WAIT', entry: null, stopLoss: null, takeProfit: null, confidence: null,
          market: symbol.toUpperCase(), timeframe, riskReward: null, timestamp: null,
          rationale: `Data unavailable (${feed.reason}). Signal withheld.`,
        });
      }
      const sig = analyzeSignal(symbol, timeframe, feed.candles);
      await env.DB.prepare(
        'INSERT INTO ai_signals (id, market, timeframe, direction, entry_price, stop_loss, take_profit, confidence, risk_reward, rationale, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
        .bind(
          crypto.randomUUID(), sig.market, sig.timeframe, sig.direction,
          sig.entry ? Number(sig.entry) : null, sig.stopLoss ? Number(sig.stopLoss) : null,
          sig.takeProfit ? Number(sig.takeProfit) : null,
          sig.confidence ? Number(sig.confidence.replace('%', '')) : null,
          sig.riskReward, sig.rationale, new Date().toISOString()
        )
        .run();

      if (sig.direction !== 'WAIT') {
        await sendTelegramAlert(
          env,
          `<b>NEXORA ${sig.direction}</b> · ${sig.market} (${sig.timeframe})\nEntry: ${sig.entry}\nSL: ${sig.stopLoss}\nTP: ${sig.takeProfit}\nConfidence: ${sig.confidence}`
        );
      }
      return json(sig);
    }

    // --- OWNER RBAC ROUTES ---
    if (pathname.startsWith('/api/owner/')) {
      const user = await getSessionUser(req, env);
      if (!user || user.role !== 'owner') return json({ error: 'FORBIDDEN' }, 403);

      if (pathname === '/api/owner/users') {
        const users = await env.DB.prepare('SELECT id, email, username, role, plan, status, created_at FROM users ORDER BY created_at DESC').all();
        return json({ users: users.results });
      }

      if (pathname === '/api/owner/audit-logs') {
        const logs = await env.DB.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 100').all();
        return json({ logs: logs.results });
      }

      if (pathname === '/api/owner/users/delete' && req.method === 'POST') {
        const { userId } = (await req.json().catch(() => ({}))) as { userId?: string };
        if (!userId || userId === user.id) return json({ error: 'CANNOT_DELETE_SELF' }, 400);
        await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(userId).run();
        await auditLog(env, user.id, 'DELETE_USER', 'user', userId);
        return json({ ok: true });
      }
    }

    // --- BROKER LIVE EXECUTION SAFETY LOCK ---
    if (pathname === '/api/broker/orders' && req.method === 'POST') {
      return json({ error: 'LIVE_EXECUTION_DISABLED' }, 403);
    }

    if (pathname.startsWith('/api/')) return json({ error: 'NOT_FOUND' }, 404);
    return env.ASSETS.fetch(req);
  },
};
