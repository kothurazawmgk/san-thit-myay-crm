import React, { useState } from 'react';
import { Building2, Check, Code2, Copy, Phone } from 'lucide-react';
import { COPY } from '../lib/i18n';
import type { Language } from '../types/crm';

interface AboutViewProps {
  lang: Language;
  brandName: string;
}

const DEVELOPER_CREDIT = 'Mobile Coder';
const CONTACT_PHONE = '09759320448';

export const AboutView: React.FC<AboutViewProps> = ({ lang, brandName }) => {
  const t = COPY[lang];
  const [copied, setCopied] = useState(false);

  const handleCopyPhone = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_PHONE);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable in restricted context
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      {/* App Identity Card */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
            <Building2 className="w-6 h-6" />
          </div>
          <div className="space-y-1.5 min-w-0">
            <h2 className="text-xl font-bold text-slate-900 font-display">{brandName}</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{t.aboutSubtitle}</p>
          </div>
        </div>

        {/* Developer & Contact Information */}
        <dl className="pt-5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="space-y-1.5">
            <dt className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
              <Code2 className="w-3.5 h-3.5 text-slate-400" />
              <span>{t.aboutDeveloperLabel}</span>
            </dt>
            <dd className="text-base font-bold text-slate-900">{DEVELOPER_CREDIT}</dd>
          </div>

          <div className="space-y-1.5">
            <dt className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-slate-400" />
              <span>{t.aboutPhoneLabel}</span>
            </dt>
            <dd className="text-base font-bold font-mono tabular-nums text-emerald-700">
              {CONTACT_PHONE}
            </dd>
          </div>
        </dl>

        {/* Direct Call & Copy Actions */}
        <div className="pt-2 flex flex-wrap items-center gap-2.5">
          <a
            href={`tel:${CONTACT_PHONE}`}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 transition-colors"
          >
            <Phone className="w-4 h-4" />
            <span>
              {t.callNow} ({CONTACT_PHONE})
            </span>
          </a>

          <button
            type="button"
            onClick={() => void handleCopyPhone()}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50 transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-700" />
                <span className="text-emerald-700">{t.aboutCopied}</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>{t.aboutCopyPhone}</span>
              </>
            )}
          </button>
        </div>
      </section>
    </div>
  );
};
