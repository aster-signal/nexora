export interface Env {
  ASSETS: Fetcher;
  SESSION_SECRET?: string;
  OWNER_KEY_HASH?: string;
  TWELVEDATA_API_KEY?: string;
  LIVE_EXECUTION_ENABLED?: string;
}

const RATE_BUCKETS = new Map<string, { count: number; resetAt: number }>();

function rateLimit(ip: string, limit = 60, windowMs = 60_000): boolean {
  const now = Date.now();
  const entry = RATE_BUCKETS.get(ip);
  if (!entry || now > entry.resetAt) {
    RATE_BUCKETS.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= limit) return false;
  entry.count += 1;
  return true;
}

async function hmacSign(payload: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function json(data: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

async function fetchLiveQuote(symbol: string, env: Env) {
  const clean = symbol.toUpperCase().replace(/[^A-Z0-9]/g, '');

  // Public spot feed for BTCUSD via Coinbase exchange API (no key required)
  if (clean === 'BTCUSD') {
    const r = await fetch('https://api.exchange.coinbase.com/products/BTC-USD/ticker', {
      headers: { 'User-Agent': 'NEXORA/2.7' },
    });
    if (!r.ok) return { available: false as const, symbol: clean, reason: 'UPSTREAM_ERROR' };
    const t = (await r.json()) as { price?: string; time?: string };
    if (!t.price) return { available: false as const, symbol: clean, reason: 'MALFORMED_TICK' };
    return {
      available: true as const,
      symbol: clean,
      source: 'coinbase-spot',
      price: Number(t.price),
      timestamp: t.time ?? new Date().toISOString(),
    };
  }

  // Gold / FX / Indices require a configured provider key; never fabricate prices
  if (!env.TWELVEDATA_API_KEY) {
    return {
      available: false as const,
      symbol: clean,
      reason: 'MARKET_DATA_PROVIDER_NOT_CONFIGURED',
    };
  }

  const tdSymbol = clean === 'XAUUSD' ? 'XAU/USD' : clean === 'EURUSD' ? 'EUR/USD' : clean;
  const url = `https://api.twelvedata.com/price?symbol=${encodeURIComponent(tdSymbol)}&apikey=${encodeURIComponent(env.TWELVEDATA_API_KEY)}`;
  const r = await fetch(url);
  if (!r.ok) return { available: false as const, symbol: clean, reason: 'UPSTREAM_ERROR' };
  const data = (await r.json()) as { price?: string };
  if (!data.price) return { available: false as const, symbol: clean, reason: 'NO_PRICE' };

  return {
    available: true as const,
    symbol: clean,
    source: 'twelvedata',
    price: Number(data.price),
    timestamp: new Date().toISOString(),
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const ip = request.headers.get('CF-Connecting-IP') ?? 'local';

    if (!rateLimit(ip)) {
      return json({ error: 'RATE_LIMITED' }, 429);
    }

    if (url.pathname === '/api/health') {
      return json({
        ok: true,
        service: 'nexora-worker',
        liveExecutionEnabled: env.LIVE_EXECUTION_ENABLED === 'true',
        marketKeyConfigured: Boolean(env.TWELVEDATA_API_KEY),
      });
    }

    if (url.pathname === '/api/market/quote') {
      const symbol = url.searchParams.get('symbol') ?? 'XAUUSD';
      const quote = await fetchLiveQuote(symbol, env);
      return json(quote);
    }

    if (url.pathname === '/api/signals/latest') {
      const symbol = url.searchParams.get('symbol') ?? 'XAUUSD';
      const timeframe = url.searchParams.get('timeframe') ?? 'H1';
      const quote = await fetchLiveQuote(symbol, env);

      // Fail-closed: emit WAIT with null targets until a full OHLC + indicator pipeline is wired
      return json({
        direction: 'WAIT',
        entry: null,
        stopLoss: null,
        takeProfit: null,
        confidence: null,
        market: symbol.toUpperCase(),
        timeframe,
        riskReward: null,
        timestamp: quote.available ? quote.timestamp : null,
        marketAvailable: quote.available,
        rationale: quote.available
          ? 'Spot tick received; multi-timeframe OHLC + SMC engine not yet attached.'
          : 'Verified market feed unavailable; signal withheld.',
      });
    }

    if (url.pathname === '/api/auth/owner-login' && request.method === 'POST') {
      if (!env.SESSION_SECRET || !env.OWNER_KEY_HASH) {
        return json({ error: 'AUTH_NOT_PROVISIONED' }, 503);
      }
      const body = (await request.json().catch(() => ({}))) as { ownerKey?: string };
      const hash = await sha256Hex(body.ownerKey ?? '');
      if (hash !== env.OWNER_KEY_HASH) {
        return json({ error: 'INVALID_CREDENTIALS' }, 401);
      }
      const payload = btoa(JSON.stringify({ role: 'owner', exp: Date.now() + 3600_000 }));
      const sig = await hmacSign(payload, env.SESSION_SECRET);
      return json(
        { authenticated: true, role: 'owner' },
        200,
        {
          'Set-Cookie': `nexora_session=${payload}.${sig}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=3600`,
        }
      );
    }

    if (url.pathname === '/api/broker/orders' && request.method === 'POST') {
      return json({ error: 'LIVE_EXECUTION_DISABLED' }, 403);
    }

    if (url.pathname.startsWith('/api/')) {
      return json({ error: 'NOT_FOUND' }, 404);
    }

    return env.ASSETS.fetch(request);
  },
};
