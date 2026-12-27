export type Lang = 'en' | 'kh' | 'zh';
export type ThemeMode = 'light' | 'dark' | 'auto';
export type Role = 'user' | 'owner';
export type SignalDirection = 'BUY' | 'SELL' | 'WAIT';

export interface Session {
  role: Role;
  name: string;
  tokenPreview?: string;
}

export interface SignalPayload {
  direction: SignalDirection;
  entry: string | null;
  stopLoss: string | null;
  takeProfit: string | null;
  confidence: string | null;
  market: string;
  timeframe: string;
  rationale: string;
  riskReward: string | null;
  timestamp: string | null;
}

export type PageId =
  | 'ai-command' | 'ai-assistant' | 'ai-research' | 'market-intel' | 'mtf-analysis'
  | 'tech-analysis' | 'smc-analysis' | 'news-analysis' | 'risk-analysis' | 'ai-history'
  | 'trading-terminal' | 'chart-workspace' | 'market-watch' | 'signal-center'
  | 'trade-planner' | 'orders' | 'open-positions' | 'trading-history'
  | 'portfolio-overview' | 'account-balance' | 'equity' | 'available-margin'
  | 'market-exposure' | 'risk-overview' | 'perf-analytics'
  | 'broker-connections' | 'mt5-connection' | 'supported-brokers'
  | 'telegram-notif' | 'webpush-notif' | 'connection-status'
  | 'profile' | 'security' | 'plans' | 'billing' | 'notif-prefs'
  | 'lang-settings' | 'appearance-settings'
  | 'owner-dashboard' | 'user-mgmt' | 'sub-mgmt' | 'trial-config' | 'custom-plans'
  | 'promotions' | 'support-links' | 'system-health' | 'audit-logs' | 'security-mgmt';

export interface NavSection {
  id: 'ai' | 'trading' | 'portfolio' | 'connections' | 'account' | 'owner';
  icon: 'ai' | 'trading' | 'portfolio' | 'connections' | 'account' | 'owner';
  ownerOnly?: boolean;
  items: PageId[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    id: 'ai',
    icon: 'ai',
    items: [
      'ai-command', 'ai-assistant', 'ai-research', 'market-intel', 'mtf-analysis',
      'tech-analysis', 'smc-analysis', 'news-analysis', 'risk-analysis', 'ai-history',
    ],
  },
  {
    id: 'trading',
    icon: 'trading',
    items: [
      'trading-terminal', 'chart-workspace', 'market-watch', 'signal-center',
      'trade-planner', 'orders', 'open-positions', 'trading-history',
    ],
  },
  {
    id: 'portfolio',
    icon: 'portfolio',
    items: [
      'portfolio-overview', 'account-balance', 'equity', 'available-margin',
      'market-exposure', 'risk-overview', 'perf-analytics',
    ],
  },
  {
    id: 'connections',
    icon: 'connections',
    items: [
      'broker-connections', 'mt5-connection', 'supported-brokers',
      'telegram-notif', 'webpush-notif', 'connection-status',
    ],
  },
  {
    id: 'account',
    icon: 'account',
    items: [
      'profile', 'security', 'plans', 'billing', 'notif-prefs',
      'lang-settings', 'appearance-settings',
    ],
  },
  {
    id: 'owner',
    icon: 'owner',
    ownerOnly: true,
    items: [
      'owner-dashboard', 'user-mgmt', 'sub-mgmt', 'trial-config', 'custom-plans',
      'promotions', 'support-links', 'system-health', 'audit-logs', 'security-mgmt',
    ],
  },
];
