# NEXORA AI — Full-Stack Auto-Analyze Signal Platform

Deployable Cloudflare Workers + D1 trading signal terminal covering **Gold (XAUUSD)**, **Forex**, and **Crypto**.

## 1. Prerequisites
- Node.js 18+ and Wrangler CLI (`npm install -g wrangler`)
- Cloudflare account (`wrangler login`)
- AI API key (**Gemini** or **OpenAI**)
- Twelve Data API key (required for live `XAUUSD` & Forex candles; Crypto uses Binance public API)

## 2. Create & Migrate D1 Database
```bash
wrangler d1 create nexora-ai-db
