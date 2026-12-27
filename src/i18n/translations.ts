import type { Lang, PageId } from '../types/nexora';

export interface Dictionary {
  brand: string;
  tagline: string;
  dataUnavailable: string;
  executionDisabled: string;
  previewMode: string;
  theme: { light: string; dark: string; auto: string };
  auth: {
    userTab: string;
    ownerTab: string;
    login: string;
    register: string;
    recover: string;
    emailOrUser: string;
    email: string;
    username: string;
    password: string;
    verificationCode: string;
    ownerKey: string;
    previewUser: string;
    previewOwner: string;
    securityNote: string;
  };
  nav: {
    ai: string;
    trading: string;
    portfolio: string;
    connections: string;
    account: string;
    owner: string;
  };
  pages: Record<PageId, string>;
  logout: string;
  signalWait: string;
  brokerSafeNote: string;
  noDataState: string;
}

export const TRANSLATIONS: Record<Lang, Dictionary> = {
  en: {
    brand: 'NEXORA',
    tagline: 'Trade Beyond Limits.',
    dataUnavailable: 'Live Data Unavailable',
    executionDisabled: 'Live Execution Disabled',
    previewMode: 'Preview Shell — Backend Pending',
    theme: { light: 'Light', dark: 'Dark', auto: 'Auto' },
    auth: {
      userTab: 'User Account',
      ownerTab: 'Owner Console',
      login: 'Sign In',
      register: 'Register',
      recover: 'Recover',
      emailOrUser: 'Email or Username',
      email: 'Email Address',
      username: 'Username',
      password: 'Password',
      verificationCode: 'Verification Code',
      ownerKey: 'Owner Key',
      previewUser: 'Enter as User (Preview)',
      previewOwner: 'Enter as Owner (Preview)',
      securityNote: 'Real authentication, hashing, rate limiting, and RBAC must run on the server.',
    },
    nav: {
      ai: 'AI Intelligence',
      trading: 'Trading',
      portfolio: 'Portfolio',
      connections: 'Connections',
      account: 'Account',
      owner: 'Owner Management',
    },
    pages: {
      'ai-command': 'AI Command Center', 'ai-assistant': 'AI Assistant', 'ai-research': 'AI Market Research',
      'market-intel': 'Market Intelligence', 'mtf-analysis': 'Multi-Timeframe Analysis',
      'tech-analysis': 'Technical Analysis', 'smc-analysis': 'Smart Money Analysis',
      'news-analysis': 'News & Economic Analysis', 'risk-analysis': 'Risk Analysis', 'ai-history': 'AI Analysis History',
      'trading-terminal': 'Trading Terminal', 'chart-workspace': 'Advanced Chart Workspace',
      'market-watch': 'Market Watch', 'signal-center': 'Signal Center', 'trade-planner': 'Trade Planner',
      orders: 'Orders', 'open-positions': 'Open Positions', 'trading-history': 'Trading History',
      'portfolio-overview': 'Portfolio Overview', 'account-balance': 'Account Balance', equity: 'Equity',
      'available-margin': 'Available Margin', 'market-exposure': 'Market Exposure',
      'risk-overview': 'Risk Overview', 'perf-analytics': 'Performance Analytics',
      'broker-connections': 'Broker Connections', 'mt5-connection': 'MT5 Connection',
      'supported-brokers': 'Supported Broker Accounts', 'telegram-notif': 'Telegram Notifications',
      'webpush-notif': 'Web Push Notifications', 'connection-status': 'Connection Status',
      profile: 'Profile', security: 'Security', plans: 'Subscription Plans', billing: 'Billing',
      'notif-prefs': 'Notification Preferences', 'lang-settings': 'Language Settings',
      'appearance-settings': 'Appearance Settings', 'owner-dashboard': 'Owner Dashboard',
      'user-mgmt': 'User Management', 'sub-mgmt': 'Subscription Management',
      'trial-config': 'Free Trial Configuration', 'custom-plans': 'Custom Plans',
      promotions: 'Promotions', 'support-links': 'Support Links', 'system-health': 'System Health',
      'audit-logs': 'Audit Logs', 'security-mgmt': 'Security Management',
    },
    logout: 'Sign Out',
    signalWait: 'Awaiting Verified Market Feed',
    brokerSafeNote: 'Broker passwords are never collected or transmitted through an unverified frontend.',
    noDataState: 'No verified data available. Connect a live market feed or authenticated backend service.',
  },
  kh: {
    brand: 'NEXORA',
    tagline: 'ជួញដូរលើសពីដែនកំណត់។',
    dataUnavailable: 'គ្មានទិន្នន័យផ្ទាល់',
    executionDisabled: 'ការអនុវត្តផ្ទាល់ត្រូវបានបិទ',
    previewMode: 'ទម្រង់សាកល្បង',
    theme: { light: 'ភ្លឺ', dark: 'ងងឹត', auto: 'ស្វ័យប្រវត្តិ' },
    auth: {
      userTab: 'គណនីអ្នកប្រើ', ownerTab: 'ផ្ទាំងម្ចាស់', login: 'ចូលគណនី', register: 'ចុះឈ្មោះ',
      recover: 'ស្ដារគណនី', emailOrUser: 'អ៊ីមែល ឬឈ្មោះអ្នកប្រើ', email: 'អ៊ីមែល',
      username: 'ឈ្ោះអ្នកប្រើ', password: 'ពាក្យសម្ងាត់', verificationCode: 'លេខកូដផ្ទៀងផ្ទាត់',
      ownerKey: 'សោម្ចាស់', previewUser: 'ចូលជាអ្នកប្រើ (សាកល្បង)',
      previewOwner: 'ចូលជាម្ចាស់ (សាកល្បង)', securityNote: 'ការផ្ទៀងផ្ទាត់ពិតប្រាកដត្រូវការម៉ាស៊ីនមេ។',
    },
    nav: {
      ai: 'បញ្ញាសិប្បនិម្មិត AI', trading: 'ការជួញដូរ', portfolio: 'ផលប័ត្រ',
      connections: 'ការតភ្ជាប់', account: 'គណនី', owner: 'ការគ្រប់គ្រងម្ចាស់',
    },
    pages: {
      'ai-command': 'មជ្ឈមណ្ឌលបញ្ជា AI', 'ai-assistant': 'ជំនួយការ AI', 'ai-research': 'ការស្រាវជ្រាវទីផ្សារ AI',
      'market-intel': 'ព័ត៌មានទីផ្សារ', 'mtf-analysis': 'ការវិភាគច្រើនពេលវេលា',
      'tech-analysis': 'ការវិភាគបច្ចេកទេស', 'smc-analysis': 'ការវិភាគ Smart Money',
      'news-analysis': 'ព័ត៌មាន និងសេដ្ឋកិច្ច', 'risk-analysis': 'ការវិភាគហានិភ័យ', 'ai-history': 'ប្រវត្តិវិភាគ AI',
      'trading-terminal': 'ស្ថានីយជួញដូរ', 'chart-workspace': 'ផ្ទាំងក្រាហ្វិកកម្រិតខ្ពស់',
      'market-watch': 'តាមដានទីផ្សារ', 'signal-center': 'មជ្ឈមណ្ឌលសញ្ញា', 'trade-planner': 'អ្នករៀបចំផែនការជួញដូរ',
      orders: 'ការបញ្ជាទិញ', 'open-positions': 'ទីតាំងបើកចំហ', 'trading-history': 'ប្រវត្តិជួញដូរ',
      'portfolio-overview': 'ទិដ្ឋភាពទូទៅផលប័ត្រ', 'account-balance': 'សមតុល្យគណនី', equity: 'ទុនសរុប',
      'available-margin': 'Margin ដែលអាចប្រើបាន', 'market-exposure': 'ហានិភ័យទីផ្សារ',
      'risk-overview': 'ទិដ្ឋភាពហានិភ័យ', 'perf-analytics': 'ការវិភាគប្រសិទ្ធភាព',
      'broker-connections': 'ការតភ្ជាប់ឈ្មួញកណ្តាល', 'mt5-connection': 'ការតភ្ជាប់ MT5',
      'supported-brokers': 'ឈ្មួញកណ្តាលដែលគាំទ្រ', 'telegram-notif': 'ការជូនដំណឹង Telegram',
      'webpush-notif': 'ការជូនដំណឹង Web Push', 'connection-status': 'ស្ថានភាពតភ្ជាប់',
      profile: 'ប្រវត្តិរូប', security: 'សុវត្ថិភាព', plans: 'គម្រោងជាវ', billing: 'វិក្កយបត្រ',
      'notif-prefs': 'ការកំណត់ការជូនដំណឹង', 'lang-settings': 'ការកំណត់ភាសា',
      'appearance-settings': 'ការកំណត់រូបរាង', 'owner-dashboard': 'ផ្ទាំងគ្រប់គ្រងម្ចាស់',
      'user-mgmt': 'ការគ្រប់គ្រងអ្នកប្រើ', 'sub-mgmt': 'ការគ្រប់គ្រងការជាវ',
      'trial-config': 'ការកំណត់សាកល្បងឥតគិតថ្លៃ', 'custom-plans': 'គម្រោងផ្ទាល់ខ្លួន',
      promotions: 'ការផ្សព្វផ្សាយ', 'support-links': 'តំណជំនួយ', 'system-health': 'សុខភាពប្រព័ន្ធ',
      'audit-logs': 'កំណត់ត្រាសវនកម្ម', 'security-mgmt': 'ការគ្រប់គ្រងសុវត្ថិភាព',
    },
    logout: 'ចាកចេញ',
    signalWait: 'កំពុងរង់ចាំទិន្នន័យទីផ្សារផ្ទាល់',
    brokerSafeNote: 'ពាក្យសម្ងាត់ឈ្មួញកណ្តាលមិនត្រូវបានប្រមូលតាម Frontend ទេ។',
    noDataState: 'មិនមានទិន្នន័យផ្ទាល់ទេ។',
  },
  zh: {
    brand: 'NEXORA',
    tagline: '超越极限，智能交易。',
    dataUnavailable: '实时数据不可用',
    executionDisabled: '实盘交易已禁用',
    previewMode: '预览界面 — 待接后端',
    theme: { light: '浅色', dark: '深色', auto: '自动' },
    auth: {
      userTab: '用户账户', ownerTab: '管理员控制台', login: '登录', register: '注册',
      recover: '找回密码', emailOrUser: '邮箱或用户名', email: '电子邮箱',
      username: '用户名', password: '密码', verificationCode: '验证码',
      ownerKey: '管理员密钥', previewUser: '以用户身份预览',
      previewOwner: '以管理员身份预览', securityNote: '真实认证、哈希、限流与权限校验需在服务端完成。',
    },
    nav: {
      ai: 'AI 智能', trading: '交易中心', portfolio: '投资组合',
      connections: '连接管理', account: '账户设置', owner: '管理员管理',
    },
    pages: {
      'ai-command': 'AI 指挥中心', 'ai-assistant': 'AI 助手', 'ai-research': 'AI 市场研究',
      'market-intel': '市场情报', 'mtf-analysis': '多周期分析',
      'tech-analysis': '技术分析', 'smc-analysis': '聪明钱分析 (SMC)',
      'news-analysis': '新闻与经济分析', 'risk-analysis': '风险分析', 'ai-history': 'AI 分析历史',
      'trading-terminal': '交易终端', 'chart-workspace': '高级图表工作区',
      'market-watch': '市场观察', 'signal-center': '信号中心', 'trade-planner': '交易计划',
      orders: '订单管理', 'open-positions': '持仓列表', 'trading-history': '交易历史',
      'portfolio-overview': '组合概览', 'account-balance': '账户余额', equity: '净值',
      'available-margin': '可用保证金', 'market-exposure': '市场敞口',
      'risk-overview': '风险概览', 'perf-analytics': '绩效分析',
      'broker-connections': '券商连接', 'mt5-connection': 'MT5 连接',
      'supported-brokers': '支持的券商账户', 'telegram-notif': 'Telegram 通知',
      'webpush-notif': '网页推送通知', 'connection-status': '连接状态',
      profile: '个人资料', security: '安全设置', plans: '订阅计划', billing: '账单记录',
      'notif-prefs': '通知偏好', 'lang-settings': '语言设置',
      'appearance-settings': '外观设置', 'owner-dashboard': '管理员仪表盘',
      'user-mgmt': '用户管理', 'sub-mgmt': '订阅管理',
      'trial-config': '免费试用配置', 'custom-plans': '自定义计划',
      promotions: '促销活动', 'support-links': '支持链接', 'system-health': '系统健康',
      'audit-logs': '审计日志', 'security-mgmt': '安全管理',
    },
    logout: '退出登录',
    signalWait: '等待已验证的市场数据',
    brokerSafeNote: '前端不会收集或传输券商密码。',
    noDataState: '暂无已验证数据。',
  },
};
