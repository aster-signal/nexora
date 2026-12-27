import React, { useState } from 'react';
import type { Dictionary } from '../i18n/translations';
import type { Lang, Role, Session, ThemeMode } from '../types/nexora';
import { Icon } from './Icon';

interface Props {
  t: Dictionary;
  lang: Lang;
  themeMode: ThemeMode;
  isDark: boolean;
  onLang: (l: Lang) => void;
  onTheme: (m: ThemeMode) => void;
  onPreviewSession: (session: Session) => void;
}

export const AuthScreen: React.FC<Props> = ({
  t, lang, themeMode, isDark, onLang, onTheme, onPreviewSession,
}) => {
  const [role, setRole] = useState<Role>('user');
  const [mode, setMode] = useState<'login' | 'register' | 'recover'>('login');
  const [status, setStatus] = useState<string | null>(null);

  const glass = isDark
    ? 'bg-[#17243A]/75 backdrop-blur-xl border border-[#BFC9D5]/20 text-slate-100'
    : 'bg-white/80 backdrop-blur-xl border border-[#BFC9D5]/60 text-[#17243A] shadow-xl';

  const input = isDark
    ? 'bg-[#0F1929]/85 border border-[#BFC9D5]/20 text-white placeholder-slate-500'
    : 'bg-white/90 border border-[#BFC9D5]/70 text-[#17243A] placeholder-[#7B8CA3]';

  const submitAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('Backend auth endpoint not connected in preview mode.');
  };

  return (
    <div className={`min-h-screen w-full flex items-center justify-center p-4 ${isDark ? 'bg-[#0B1220]' : 'bg-gradient-to-br from-[#F4F7FA] via-white to-[#E8EEF5]'}`}>
      <div className="fixed top-4 right-4 flex gap-2 z-20">
        <div className={`flex rounded-xl p-1 ${glass}`}>
          {(['en', 'kh', 'zh'] as Lang[]).map((c) => (
            <button key={c} onClick={() => onLang(c)} className={`px-2.5 py-1 text-xs font-semibold rounded-lg ${lang === c ? 'bg-[#17243A] text-white' : 'opacity-70'}`}>
              {c.toUpperCase()}
            </button>
          ))}
        </div>
        <div className={`flex rounded-xl p-1 ${glass}`}>
          {(['light', 'dark', 'auto'] as ThemeMode[]).map((m) => (
            <button key={m} onClick={() => onTheme(m)} className={`px-2.5 py-1 text-xs font-semibold rounded-lg ${themeMode === m ? 'bg-[#19B889] text-white' : 'opacity-70'}`}>
              {t.theme[m]}
            </button>
          ))}
        </div>
      </div>

      <div className={`w-full max-w-md rounded-3xl p-7 ${glass}`}>
        <div className="mb-6">
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-[#19B889]" />
            {t.brand}
          </h1>
          <p className="text-xs opacity-70 mt-1">{t.tagline}</p>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[#BFC9D5]/20 mb-5">
          {(['user', 'owner'] as Role[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => { setRole(r); setMode('login'); setStatus(null); }}
              className={`py-2 text-xs font-semibold rounded-xl ${role === r ? 'bg-[#17243A] text-white' : 'opacity-75'}`}
            >
              {r === 'user' ? t.auth.userTab : t.auth.ownerTab}
            </button>
          ))}
        </div>

        <div className="flex gap-4 text-xs font-semibold border-b border-[#BFC9D5]/30 pb-2 mb-4">
          {(['login', 'register', 'recover'] as const).map((m) => (
            <button key={m} type="button" onClick={() => setMode(m)} className={mode === m ? 'text-[#19B889]' : 'opacity-65'}>
              {t.auth[m]}
            </button>
          ))}
        </div>

        <form onSubmit={submitAuth} className="space-y-3">
          {role === 'owner' ? (
            <>
              <input type="password" required placeholder={t.auth.ownerKey} className={`w-full px-3.5 py-2.5 rounded-xl text-sm outline-none ${input}`} />
              {mode !== 'recover' && (
                <input type="password" required placeholder={t.auth.password} className={`w-full px-3.5 py-2.5 rounded-xl text-sm outline-none ${input}`} />
              )}
            </>
          ) : (
            <>
              {mode === 'register' && (
                <input type="text" required placeholder={t.auth.username} className={`w-full px-3.5 py-2.5 rounded-xl text-sm outline-none ${input}`} />
              )}
              <input type="text" required placeholder={mode === 'login' ? t.auth.emailOrUser : t.auth.email} className={`w-full px-3.5 py-2.5 rounded-xl text-sm outline-none ${input}`} />
              {mode !== 'recover' && (
                <input type="password" required placeholder={t.auth.password} className={`w-full px-3.5 py-2.5 rounded-xl text-sm outline-none ${input}`} />
              )}
              {mode === 'login' && (
                <input type="text" required placeholder={t.auth.verificationCode} className={`w-full px-3.5 py-2.5 rounded-xl text-sm outline-none ${input}`} />
              )}
            </>
          )}
          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#17243A] text-white text-sm font-semibold">
            {t.auth[mode]}
          </button>
        </form>

        {status && <p className="text-xs text-amber-600 mt-3">{status}</p>}

        <div className="mt-4 pt-4 border-t border-[#BFC9D5]/30 grid grid-cols-1 gap-2">
          <button
            type="button"
            onClick={() => onPreviewSession({ role, name: role === 'owner' ? 'Owner (Preview)' : 'Trader (Preview)' })}
            className="w-full py-2.5 rounded-xl bg-[#19B889] text-white text-xs font-semibold"
          >
            {role === 'owner' ? t.auth.previewOwner : t.auth.previewUser}
          </button>
        </div>

        <p className="text-[11px] opacity-70 mt-4 flex items-start gap-2">
          <Icon name="lock" className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#19B889]" />
          <span>{t.auth.securityNote}</span>
        </p>
      </div>
    </div>
  );
};
