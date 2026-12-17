import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Facebook,
  KeyRound,
  Lock,
  Mail,
  Phone,
  Send,
  ShieldCheck,
  Users,
  Youtube,
} from 'lucide-react';
import { COPY } from '../lib/i18n';
import { SUPPORT_INFO } from '../lib/userGuideData';
import type { Language } from '../types/crm';

interface AboutViewProps {
  lang: Language;
  brandName: string;
  deviceId: string;
  isActivated: boolean;
  trialDaysRemaining: number;
  onOpenActivation: () => void;
  onLockActivation?: () => void;
}

interface RuleItem {
  icon: React.ComponentType<{ className?: string }>;
  title: Record<Language, string>;
  body: Record<Language, string>;
}

const APP_RULES: RuleItem[] = [
  {
    icon: ShieldCheck,
    title: {
      my: '၁။ အကောင့်နှင့် အချက်အလက် လုံခြုံရေး (Data Isolation)',
      en: '1. Account & Data Isolation',
    },
    body: {
      my: 'အတည်ပြုပြီးသော Google အကောင့်ဖြင့်သာ Cloud Sync အသုံးပြုနိုင်ပြီး အကျိုးဆောင်တစ်ဦးချင်းစီ၏ ဖောက်သည်၊ အိမ်ခြံမြေနှင့် Follow-up ဒေတာများကို သီးသန့်လုံခြုံစွာ ထိန်းသိမ်းထားပါသည်။',
      en: 'Cloud sync requires a verified Google account. Each agent’s client, property, and follow-up records are strictly isolated by ownership.',
    },
  },
  {
    icon: Users,
    title: {
      my: '၂။ Admin နှင့် Team အခွင့်အာဏာ စည်းကမ်း',
      en: '2. Admin & Team Role Access',
    },
    body: {
      my: 'Admin အခွင့်အာဏာရှိသူများသာ အဖွဲ့ဝင်စာရင်း စီမံခန့်ခွဲခြင်းနှင့် ရုံးတစ်ခုလုံး၏ ဒေတာများကို ခြုံငုံကြည့်ရှုနိုင်ပြီး Super Admin က Admin အခွင့်အာဏာ ပေးအပ်/ရုပ်သိမ်းခြင်း ပြုလုပ်နိုင်ပါသည်။',
      en: 'Only Admins can manage team members and view agency-wide records. Admin privileges are granted and revoked by the Super Admin.',
    },
  },
  {
    icon: Lock,
    title: {
      my: '၃။ ပြီးစီးပြီး မှတ်တမ်း Lock ချခြင်း (Audit Lock)',
      en: '3. Audit Lock for Completed Records',
    },
    body: {
      my: 'ရောင်းပြီးဖြစ်သော အိမ်ခြံမြေ (Sold) နှင့် ပြီးစီးပြီး/ပယ်ဖျက်ပြီး Follow-up မှတ်တမ်းများကို စာရင်းအင်း မှန်ကန်စေရန် အလိုအလျောက် Lock ချထားပြီး ထပ်မံပြင်ဆင်၍ မရပါ။',
      en: 'Sold properties and completed or cancelled follow-up logs are locked against further edits to preserve audit integrity.',
    },
  },
  {
    icon: CheckCircle2,
    title: {
      my: '၄။ အချက်အလက် မှန်ကန်မှု စစ်ဆေးခြင်း (Validation)',
      en: '4. Strict Input & Schema Validation',
    },
    body: {
      my: 'ဖောက်သည်အမည်၊ ဖုန်းနံပါတ်၊ အီးမေးလ်၊ ဈေးနှုန်းနှင့် နေ့ရက်အားလုံးကို စနစ်နှင့် Firebase Rule နှစ်ဖက်လုံးမှ စစ်ဆေးကာကွယ်ထားပြီး ဖောက်သည်ရှိမှသာ Follow-up မှတ်တမ်း ဖန်တီးနိုင်ပါသည်။',
      en: 'Client names, phone numbers, emails, budgets, and dates are validated both in-app and in Firestore rules, and follow-ups must link to a valid client.',
    },
  },
  {
    icon: Database,
    title: {
      my: '၅။ Offline သိမ်းဆည်းမှုနှင့် ဓာတ်ပုံစည်းကမ်း',
      en: '5. Offline Sync & Local Photo Storage',
    },
    body: {
      my: 'အင်တာနက်မရှိချိန်တွင် ဒေတာများကို စက်ထဲတွင် လုံခြုံစွာ သိမ်းဆည်းထားပြီး အွန်လိုင်းပြန်ရသည်နှင့် အလိုအလျောက် Cloud Sync လုပ်ပေးပါသည်။ အိမ်ခြံမြေဓာတ်ပုံများကို စက်ထဲတွင်သာ (တစ်ခုလျှင် အများဆုံး ၁၂ ပုံ) သိမ်းဆည်းထားပါသည်။',
      en: 'Records save locally while offline and sync automatically when online. Property photos are stored locally on-device (up to 12 photos per listing).',
    },
  },
];

export const AboutView: React.FC<AboutViewProps> = ({
  lang,
  brandName,
  deviceId,
  isActivated,
  trialDaysRemaining,
  onOpenActivation,
  onLockActivation,
}) => {
  const t = COPY[lang];
  const [copiedField, setCopiedField] = useState<'device' | 'phone' | 'email' | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyText = async (field: 'device' | 'phone' | 'email', value: string) => {
    let copied = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(value);
        copied = true;
      }
    } catch {
      // Fallback below
    }
    if (!copied) {
      try {
        const el = document.createElement('textarea');
        el.value = value;
        el.setAttribute('readonly', '');
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        el.setSelectionRange(0, el.value.length);
        copied = document.execCommand('copy');
        document.body.removeChild(el);
      } catch {
        copied = false;
      }
    }
    if (copied) {
      setCopiedField(field);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setCopiedField(null), 2000);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      {/* App Identity Card */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
            <Building2 className="w-6 h-6" />
          </div>
          <div className="space-y-1.5 min-w-0">
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 font-display">
              {brandName}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {t.aboutSubtitle}
            </p>
          </div>
        </div>
      </section>

      {/* License & Activation Card */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 font-display flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <span>{t.licenseScreenTitle}</span>
            </h3>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-200 select-all">
                {deviceId}
              </span>
              <button
                type="button"
                onClick={() => void handleCopyText('device', deviceId)}
                className="inline-flex items-center gap-1 min-h-[30px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                aria-label={t.licenseCopyDeviceId}
              >
                {copiedField === 'device' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                    <span className="text-emerald-700 dark:text-emerald-400">{t.aboutCopied}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{t.licenseCopyDeviceId}</span>
                  </>
                )}
              </button>
              <span aria-hidden="true">·</span>
              <span
                className={
                  isActivated
                    ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                    : 'font-semibold text-amber-700 dark:text-amber-400 tabular-nums'
                }
              >
                {isActivated
                  ? t.licenseStatusActivated
                  : `${t.licenseStatusTrialPrefix}: ${trialDaysRemaining} ${t.licenseStatusTrialSuffix}`}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenActivation}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-medium transition-colors cursor-pointer"
            >
              <KeyRound className="w-4 h-4 shrink-0" />
              <span>{t.licenseManageBtn}</span>
            </button>
            {!isActivated && onLockActivation && (
              <button
                type="button"
                onClick={onLockActivation}
                className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>{t.licenseLockBtn}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Rules Section */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-900 dark:bg-emerald-700 text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="space-y-1 min-w-0">
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 font-display">
              {lang === 'my'
                ? 'အသုံးပြုမှုနှင့် လုံခြုံရေး စည်းကမ်းများ (Rules)'
                : 'Usage & Security Rules'}
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {lang === 'my'
                ? 'စနစ်အတွင်း ဒေတာလုံခြုံရေးနှင့် အဖွဲ့အစည်းအသုံးပြုမှုအတွက် သတ်မှတ်ထားသော Rule များ'
                : 'Security, role access, and data integrity rules enforced across the CRM.'}
            </p>
          </div>
        </div>

        <ul className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
          {APP_RULES.map((rule, idx) => {
            const Icon = rule.icon;
            return (
              <li key={idx} className="py-4 first:pt-4 last:pb-0 flex items-start gap-3.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="space-y-1 min-w-0">
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {rule.title[lang]}
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {rule.body[lang]}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Developer & Support Card */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-4">
        <div className="space-y-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 font-display">
            ဆက်သွယ်ရန် / နည်းပညာအကူအညီရယူရန် (Developer & Support)
          </h3>
          <p className="text-lg sm:text-2xl font-bold text-slate-700 dark:text-slate-200 font-display tracking-tight pt-1">
            Developed by:{' '}
            <span className="font-extrabold text-emerald-700 dark:text-emerald-400">
              {SUPPORT_INFO.developer}
            </span>
          </p>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
          {/* Telegram */}
          <div className="py-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <Send className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                Telegram
              </span>
            </div>

            <a
              href={SUPPORT_INFO.telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Telegram ဖွင့်ရန်</span>
            </a>
          </div>

          {/* Phone / Viber */}
          <div className="py-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <Phone className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Phone / Viber</p>
                <a
                  href={`tel:${SUPPORT_INFO.phone}`}
                  className="text-xs sm:text-sm font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  {SUPPORT_INFO.phone}
                </a>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <a
                href={`tel:${SUPPORT_INFO.phone}`}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium transition-colors whitespace-nowrap"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>ခေါ်ဆိုရန်</span>
              </a>
              <button
                type="button"
                onClick={() => void handleCopyText('phone', SUPPORT_INFO.phone)}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
              >
                {copiedField === 'phone' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                    <span className="text-emerald-700 dark:text-emerald-400">ကူးယူပြီးပါပြီ</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Email */}
          <div className="py-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <Mail className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Email</p>
                <a
                  href={`mailto:${SUPPORT_INFO.email}`}
                  className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 hover:underline break-all"
                >
                  {SUPPORT_INFO.email}
                </a>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <a
                href={`mailto:${SUPPORT_INFO.email}`}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Email ပို့ရန်</span>
              </a>
              <button
                type="button"
                onClick={() => void handleCopyText('email', SUPPORT_INFO.email)}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
              >
                {copiedField === 'email' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                    <span className="text-emerald-700 dark:text-emerald-400">ကူးယူပြီးပါပြီ</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Facebook */}
          <div className="py-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <Facebook className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                Facebook
              </span>
            </div>

            <a
              href={SUPPORT_INFO.facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Facebook className="w-3.5 h-3.5" />
              <span>Facebook ဖွင့်ရန်</span>
            </a>
          </div>

          {/* Youtube */}
          <div className="pt-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <Youtube className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                Youtube
              </span>
            </div>

            <a
              href={SUPPORT_INFO.youtubeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Youtube className="w-3.5 h-3.5" />
              <span>Youtube ဖွင့်ရန်</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
};
