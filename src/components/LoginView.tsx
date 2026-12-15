import React, { useState } from 'react';
import {
  CheckCircle2,
  Languages,
  LogIn,
  ShieldCheck,
  User as UserIcon,
  Users,
  WifiOff,
} from 'lucide-react';
import { ACCOUNT_ROLE_LABELS, COPY } from '../lib/i18n';
import type { AccountRole, Language } from '../types/crm';

interface LoginViewProps {
  lang: Language;
  brandName: string;
  browserOnline: boolean;
  authError: string | null;
  onToggleLanguage: () => void;
  onSignIn: (intendedRole: AccountRole) => Promise<void>;
  onContinueOffline: () => void;
}

const ROLE_OPTIONS: Array<{
  role: AccountRole;
  icon: React.ComponentType<{ className?: string }>;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  descMy: string;
  descEn: string;
}> = [
  {
    role: 'admin',
    icon: ShieldCheck,
    accentBg: 'bg-emerald-50',
    accentText: 'text-emerald-700',
    accentBorder: 'border-emerald-600 ring-1 ring-emerald-600/20',
    descMy:
      'အဖွဲ့သားအားလုံး၏ ဖောက်သည်၊ အိမ်ခြံမြေနှင့် Follow-up များကို စီမံနိုင်ပြီး Admin / Team / User အကောင့် ခွင့်ပြုချက်များ သတ်မှတ်နိုင်သည်။',
    descEn:
      'Full agency oversight across all leads, properties, and follow-ups, plus Admin / Team / User role management.',
  },
  {
    role: 'team',
    icon: Users,
    accentBg: 'bg-sky-50',
    accentText: 'text-sky-700',
    accentBorder: 'border-sky-600 ring-1 ring-sky-600/20',
    descMy:
      'အဖွဲ့လိုက် မျှဝေထားသော အိမ်ခြံမြေစာရင်းများနှင့် အဖွဲ့သားစာရင်းကို ကြည့်ရှုပြီး မိမိဖောက်သည်များကို စီမံနိုင်သည်။',
    descEn:
      'Access shared agency property listings and the team directory while managing your own client pipeline.',
  },
  {
    role: 'user',
    icon: UserIcon,
    accentBg: 'bg-slate-100',
    accentText: 'text-slate-700',
    accentBorder: 'border-slate-900 ring-1 ring-slate-900/15',
    descMy:
      'မိမိကိုယ်ပိုင် ဖောက်သည်၊ Follow-up နှင့် အိမ်ခြံမြေစာရင်းများကို သီးသန့်လုံခြုံစွာ သိမ်းဆည်းစီမံနိုင်သည်။',
    descEn:
      'Private personal workspace for managing your own leads, follow-ups, and property listings securely.',
  },
];

export const LoginView: React.FC<LoginViewProps> = ({
  lang,
  brandName,
  browserOnline,
  authError,
  onToggleLanguage,
  onSignIn,
  onContinueOffline,
}) => {
  const t = COPY[lang];
  const [selectedRole, setSelectedRole] = useState<AccountRole>('user');
  const [signingIn, setSigningIn] = useState(false);

  const handleLoginClick = async () => {
    setSigningIn(true);
    try {
      await onSignIn(selectedRole);
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between px-4 py-6 sm:p-8 pt-safe-mobile pb-safe">
      {/* Top Language Toggle */}
      <div className="w-full max-w-lg mx-auto flex items-center justify-end">
        <button
          type="button"
          onClick={onToggleLanguage}
          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Languages className="w-3.5 h-3.5" />
          <span>{lang === 'my' ? 'English' : 'မြန်မာ'}</span>
        </button>
      </div>

      {/* Main Centered Login Card */}
      <main className="w-full max-w-lg mx-auto my-6">
        <div className="bg-white border border-slate-200 rounded-3xl shadow-sm p-6 sm:p-8 space-y-6">
          {/* Brand Header */}
          <div className="text-center space-y-3">
            <img
              src="/icon-192.png"
              alt={brandName}
              className="w-16 h-16 mx-auto rounded-2xl border border-slate-100 shadow-xs object-cover"
            />
            <div className="space-y-1">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 font-display">
                {brandName}
              </h1>
              <p className="text-sm font-medium text-slate-700">{t.loginTitle}</p>
              <p className="text-xs text-slate-500 leading-relaxed max-w-sm mx-auto">
                {t.loginSubtitle}
              </p>
            </div>
          </div>

          {/* 3-Tier Account Selector */}
          <div className="space-y-2.5" role="radiogroup" aria-label={t.loginTitle}>
            {ROLE_OPTIONS.map((item) => {
              const Icon = item.icon;
              const active = selectedRole === item.role;
              return (
                <button
                  key={item.role}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setSelectedRole(item.role)}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-start gap-3 cursor-pointer ${
                    active
                      ? `bg-white ${item.accentBorder}`
                      : 'bg-slate-50/60 border-slate-200 hover:bg-white hover:border-slate-300'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.accentBg} ${item.accentText}`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {ACCOUNT_ROLE_LABELS[item.role][lang]}
                      </span>
                      {active && (
                        <CheckCircle2 className={`w-4 h-4 shrink-0 ${item.accentText}`} />
                      )}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {lang === 'my' ? item.descMy : item.descEn}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Server-Verified RBAC Transparency Note */}
          <p className="text-[11px] text-slate-500 leading-relaxed bg-slate-50 border border-slate-200/70 rounded-xl px-3.5 py-2.5">
            {lang === 'my'
              ? 'Google အကောင့်ဖြင့် ဝင်ရောက်ပြီးနောက် Cloud Firestore မှ အတည်ပြုထားသော သင့်အကောင့်အဆင့် (Admin / Team / User) အတိုင်း လုံခြုံစွာ ဖွင့်ပေးပါမည်။'
              : 'After signing in with Google, your verified role (Admin / Team / User) is securely enforced by Cloud Firestore.'}
          </p>

          {!browserOnline && (
            <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
              <WifiOff className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                {lang === 'my'
                  ? 'လက်ရှိတွင် အင်တာနက်မရှိပါ။ အောက်ပါ အော့ဖ်လိုင်းခလုတ်ဖြင့် ဆက်လက်အသုံးပြုနိုင်ပါသည်။'
                  : 'You are currently offline. You can continue using Local User Mode below.'}
              </span>
            </div>
          )}

          {authError && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
              {authError}
            </div>
          )}

          {/* Primary Google Sign-In CTA */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => void handleLoginClick()}
              disabled={signingIn || !browserOnline}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <LogIn className="w-4 h-4 shrink-0" />
              <span>
                {signingIn
                  ? lang === 'my'
                    ? 'ဝင်ရောက်နေသည်...'
                    : 'Signing in...'
                  : `${ACCOUNT_ROLE_LABELS[selectedRole][lang]} · ${
                      lang === 'my' ? 'Google ဖြင့် ဝင်ရောက်ရန်' : 'Sign in with Google'
                    }`}
              </span>
            </button>

            <button
              type="button"
              onClick={onContinueOffline}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors cursor-pointer"
            >
              {t.continueOffline}
            </button>
          </div>
        </div>
      </main>

      <footer className="w-full max-w-lg mx-auto text-center text-[11px] text-slate-400">
        {brandName} · Admin · Team · User
      </footer>
    </div>
  );
};
