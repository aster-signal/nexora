import { useEffect, useState } from 'react';
import type { Dictionary } from '../i18n/translations';
import type { SignalPayload } from '../types/nexora';
import { Icon } from './Icon';

interface Props {
  t: Dictionary;
  glassClass: string;
  softClass: string;
}

const MARKETS = ['XAUUSD', 'EURUSD', 'BTCUSD', 'US30'] as const;
const TIMEFRAMES = ['M15', 'H1', 'H4', 'D1'] as const;

export const TradingTerminal: React.FC<Props> = ({ t, glassClass, softClass }) => {
  const [market, setMarket] = useState<string>('BTCUSD');
  const [timeframe, setTimeframe] = useState<string>('H1');
  const [overlays, setOverlays] = useState({ ema: true, rsi: false, smc: true });
  const [quoteText, setQuoteText] = useState<string>(t.dataUnavailable);
  const [quoteOk, setQuoteOk] = useState(false);
  const [signal, setSignal] = useState<SignalPayload>({
    direction: 'WAIT',
    entry: null,
    stopLoss: null,
    takeProfit: null,
    confidence: null,
    market: 'BTCUSD',
    timeframe: 'H1',
    rationale: t.signalWait,
    riskReward: null,
    timestamp: null,
  });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [qRes, sRes] = await Promise.all([
          fetch(`/api/market/quote?symbol=${encodeURIComponent(market)}`),
          fetch(`/api/signals/latest?symbol=${encodeURIComponent(market)}&timeframe=${encodeURIComponent(timeframe)}`),
        ]);
        const q = await qRes.json();
        const s = await sRes.json();
        if (!active) return;

        if (q.available && typeof q.price === 'number') {
          setQuoteOk(true);
          setQuoteText(`${market} ${q.price.toFixed(2)} (${q.source})`);
        } else {
          setQuoteOk(false);
          setQuoteText(t.dataUnavailable);
        }

        setSignal({
          direction: s.direction ?? 'WAIT',
          entry: s.entry ?? null,
          stopLoss: s.stopLoss ?? null,
          takeProfit: s.takeProfit ?? null,
          confidence: s.confidence ?? null,
          market,
          timeframe,
          rationale: s.rationale ?? t.signalWait,
          riskReward: s.riskReward ?? null,
          timestamp: s.timestamp ?? null,
        });
      } catch {
        if (!active) return;
        setQuoteOk(false);
        setQuoteText(t.dataUnavailable);
      }
    })();
    return () => {
      active = false;
    };
  }, [market, timeframe, t.dataUnavailable, t.signalWait]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <section className={`xl:col-span-9 rounded-3xl p-5 flex flex-col min-h-[440px] ${glassClass}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#BFC9D5]/30">
          <div className="flex flex-wrap gap-1.5">
            {MARKETS.map((m) => (
              <button
                key={m}
                onClick={() => setMarket(m)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${market === m ? 'bg-[#17243A] text-white' : softClass}`}
              >
                {m}
              </button>
            ))}
          </div>
          <div className="flex gap-1">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf}
                onClick={() => setTimeframe(tf)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${timeframe === tf ? 'bg-[#19B889] text-white' : 'opacity-70'}`}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
          <div className="flex gap-2">
            {(['ema', 'rsi', 'smc'] as const).map((k) => (
              <button
                key={k}
                onClick={() => setOverlays((prev) => ({ ...prev, [k]: !prev[k] }))}
                className={`px-2.5 py-1 rounded-lg border ${overlays[k] ? 'border-[#19B889] text-[#19B889] font-semibold' : 'border-[#BFC9D5]/40 opacity-70'}`}
              >
                {k.toUpperCase()}
              </button>
            ))}
          </div>
          <span
            className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full ${
              quoteOk ? 'text-[#19B889] bg-[#19B889]/10' : 'text-amber-600 bg-amber-500/10'
            }`}
          >
            <Icon name="alert" className="w-3.5 h-3.5" />
            {quoteText}
          </span>
        </div>

        <div className={`flex-1 rounded-2xl border border-dashed border-[#BFC9D5]/70 flex flex-col items-center justify-center p-8 text-center ${softClass}`}>
          <Icon name="trading" className="w-10 h-10 text-[#19B889] mb-3" />
          <div className="text-sm font-semibold">{market} · {timeframe}</div>
          <p className="text-xs opacity-75 max-w-md mt-2">{signal.rationale}</p>
        </div>
      </section>

      <aside className={`xl:col-span-3 rounded-3xl p-5 space-y-2.5 ${glassClass}`}>
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold">{t.pages['signal-center']}</h2>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#BFC9D5]/30">{signal.direction}</span>
        </div>
        {[
          ['Entry', signal.entry ?? '—'],
          ['Stop Loss', signal.stopLoss ?? '—'],
          ['Full Take Profit', signal.takeProfit ?? '—'],
          ['Confidence', signal.confidence ?? '—'],
          ['Risk / Reward', signal.riskReward ?? '—'],
          ['Timestamp', signal.timestamp ?? '—'],
        ].map(([label, val]) => (
          <div key={label} className={`flex justify-between px-3 py-2 rounded-xl text-xs ${softClass}`}>
            <span className="opacity-70">{label}</span>
            <span className="font-semibold">{val}</span>
          </div>
        ))}
      </aside>
    </div>
  );
};
