import React, { useEffect, useMemo, useState } from 'react';
import { AuthScreen } from './components/AuthScreen';
import { Icon } from './components/Icon';
import { TradingTerminal } from './components/TradingTerminal';
import { TRANSLATIONS } from './i18n/translations';
import { NAV_SECTIONS, type Lang, type PageId, type Session, type ThemeMode } from './types/nexora';

export default function App() {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('nexora.lang') as Lang) || 'en');
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => (localStorage.getItem('nexora.theme') as ThemeMode) || 'light');
  const [systemDark, setSystemDark] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [activePage, setActivePage] = useState<PageId>('trading-terminal');
  const [expandedCat, setExpandedCat] = useState<string>('trading');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem('nexora.lang', lang);
  }, [lang]);

  useEffect(() => {
    localStorage.setItem('nexora.theme', themeMode);
  }, [themeMode]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemDark(mq.matches);
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const isDark = themeMode === 'dark' || (themeMode === 'auto' && systemDark);
  const t = TRANSLATIONS[lang];

  const glassClass = isDark
    ? 'bg-[#17243A]/75 backdrop-blur-xl border border-[#BFC9D5]/20 text-slate-100'
    : 'bg-white/80 backdrop-blur-xl border border-[#BFC9D5]/60 text-[#17243A] shadow-sm';

  const softClass = isDark ? 'bg-[#0F1929]/60 border border-[#BFC9D5]/15' : 'bg-white/60 border border-[#BFC9D5]/40';

  const visibleSections = useMemo(
    () => NAV_SECTIONS.filter((s) => !s.ownerOnly || session?.role === 'owner'),
    [session?.role]
  );

  if (!session) {
    return (
      <AuthScreen
        t={t}
        lang={lang}
        themeMode={themeMode}
        isDark={isDark}
        onLang={setLang}
        onTheme={setThemeMode}
        onPreviewSession={(s) => {
          setSession(s);
          setActivePage(s.role === 'owner' ? 'owner-dashboard' : 'trading-terminal');
          setExpandedCat(s.role === 'owner' ? 'owner' : 'trading');
        }}
      />
    );
  }

  return (
    <div className={`min-h-screen flex ${isDark ? 'bg-[#0B1220] text-slate-100' : 'bg-gradient-to-br from-[#F4F7FA] via-white to-[#E8EEF5] text-[#17243A]'}`}>
      {sidebarOpen && <div onClick={() => setSidebarOpen(false)} className="fixed inset-0 bg-black/30 z-30 lg:hidden" />}

      <aside className={`fixed lg:static inset-y-0 left-0 z-40 w-72 shrink-0 flex flex-col border-r border-[#BFC9D5]/40 transition-transform ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'} ${glassClass}`}>
        <div className="p-5 flex items-center justify-between border-b border-[#BFC9D5]/30">
          <div>
            <div className="font-bold text-lg flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#19B889]" />
              {t.brand}
            </div>
            <div className="text-[11px] opacity-70">{t.tagline}</div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden p-1.5"><Icon name="close" /></button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1.5">
          {visibleSections.map((sec) => {
            const open = expandedCat === sec.id;
            return (
              <div key={sec.id}>
                <button
                  onClick={() => setExpandedCat(open ? '' : sec.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold ${open ? 'bg-[#17243A] text-white' : 'hover:bg-[#19B889]/10'}`}
                >
                  <Icon name={sec.icon} />
                  {t.nav[sec.id]}
                </button>
                {open && (
                  <div className="mt-1 ml-3 pl-3 border-l border-[#BFC9D5]/40 space-y-0.5">
                    {sec.items.map((page) => (
                      <button
                        key={page}
                        onClick={() => { setActivePage(page); setSidebarOpen(false); }}
                        className={`w-full text-left px-3 py-1.5 rounded-lg text-xs ${activePage === page ? 'bg-[#19B889]/15 text-[#19B889] font-semibold' : 'opacity-75 hover:opacity-100'}`}
                      >
                        {t.pages[page]}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#BFC9D5]/30 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 opacity-75"><Icon name="globe" />Lang</span>
            <div className="flex gap-1">
              {(['en', 'kh', 'zh'] as Lang[]).map((c) => (
                <button key={c} onClick={() => setLang(c)} className={`px-2 py-0.5 rounded-md font-semibold ${lang === c ? 'bg-[#19B889] text-white' : softClass}`}>
                  {c.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          <button onClick={() => setSession(null)} className={`w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-semibold ${softClass}`}>
            <Icon name="logout" />{t.logout}
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className={`sticky top-0 z-20 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-[#BFC9D5]/40 ${glassClass}`}>
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-1.5"><Icon name="menu" /></button>
            <div>
              <h1 className="text-sm sm:text-base font-bold">{t.pages[activePage]}</h1>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#19B889]/15 text-[#19B889]">{session.role.toUpperCase()}</span>
                <span className="text-[11px] opacity-70">{t.previewMode}</span>
              </div>
            </div>
          </div>

          <div className={`flex rounded-xl p-1 ${softClass}`}>
            {(['light', 'dark', 'auto'] as ThemeMode[]).map((m) => (
              <button key={m} onClick={() => setThemeMode(m)} className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg ${themeMode === m ? 'bg-[#17243A] text-white' : 'opacity-70'}`}>
                {t.theme[m]}
              </button>
            ))}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 overflow-x-hidden">
          {activePage === 'trading-terminal' || activePage === 'chart-workspace' ? (
            <TradingTerminal t={t} glassClass={glassClass} softClass={softClass} />
          ) : (
            <section className={`rounded-3xl p-6 ${glassClass}`}>
              <h2 className="text-lg font-bold mb-3">{t.pages[activePage]}</h2>
              <div className={`rounded-2xl border border-dashed border-[#BFC9D5]/70 p-10 text-center ${softClass}`}>
                <p className="text-sm font-semibold">{t.dataUnavailable}</p>
                <p className="text-xs opacity-75 max-w-md mx-auto mt-1.5">{t.noDataState}</p>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
