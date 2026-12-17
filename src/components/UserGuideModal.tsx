import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Building2,
  Check,
  ChevronDown,
  Copy,
  Database,
  ExternalLink,
  HelpCircle,
  KeyRound,
  Mail,
  Phone,
  Search,
  Send,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  SUPPORT_INFO,
  USER_GUIDE_SECTIONS,
  type GuideIconKey,
  type GuideSection,
} from '../lib/userGuideData';

interface UserGuideModalProps {
  open: boolean;
  onClose: () => void;
}

const ICON_MAP: Record<GuideIconKey, React.ComponentType<{ className?: string }>> = {
  activation: KeyRound,
  properties: Building2,
  ai: Sparkles,
  clients: Users,
  offline: Database,
  faq: HelpCircle,
};

export const UserGuideModal: React.FC<UserGuideModalProps> = ({ open, onClose }) => {
  const [search, setSearch] = useState('');
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({
    'getting-started': true,
  });
  const [copiedField, setCopiedField] = useState<'phone' | 'email' | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const filteredSections = useMemo<GuideSection[]>(() => {
    const q = search.trim().toLowerCase();
    if (!q) return USER_GUIDE_SECTIONS;
    return USER_GUIDE_SECTIONS.filter((sec) => {
      if (
        sec.title.toLowerCase().includes(q) ||
        sec.subtitle.toLowerCase().includes(q) ||
        sec.keywords.some((kw) => kw.toLowerCase().includes(q))
      ) {
        return true;
      }
      return sec.subsections.some(
        (sub) =>
          sub.heading.toLowerCase().includes(q) ||
          sub.steps.some((step) => step.toLowerCase().includes(q))
      );
    });
  }, [search]);

  if (!open) return null;

  const isSearching = search.trim().length > 0;
  const allExpanded =
    filteredSections.length > 0 && filteredSections.every((s) => Boolean(openIds[s.id]));

  const toggleSection = (id: string) => {
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleAllSections = () => {
    const nextState = !allExpanded;
    const next: Record<string, boolean> = {};
    filteredSections.forEach((s) => {
      next[s.id] = nextState;
    });
    setOpenIds((prev) => ({ ...prev, ...next }));
  };

  const handleCopy = async (field: 'phone' | 'email', value: string) => {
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
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 dark:bg-slate-950/80 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-guide-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-3xl bg-slate-50 dark:bg-slate-950 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Header */}
        <div className="px-5 sm:px-6 py-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="user-guide-modal-title"
                className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 font-display truncate"
              >
                အသုံးပြုနည်းလမ်းညွှန် (User Guide)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                ဆန်းသစ်မြေ အိမ်ခြံမြေ CRM · Offline တွင်ပါ အချိန်မရွေး ဖတ်ရှုနိုင်သည်
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
            aria-label="ပိတ်ရန်"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sticky Quick Search Toolbar */}
        <div className="px-5 sm:px-6 py-3.5 bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 space-y-2.5 shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ခေါင်းစဉ် သို့မဟုတ် စကားလုံးဖြင့် ရှာရန် (ဥပမာ - Serial Key, AI, Offline, Backup)..."
                className="w-full min-h-[44px] pl-10 pr-9 py-2 text-sm bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  aria-label="ရှာဖွေမှု ရှင်းရန်"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {!isSearching && filteredSections.length > 0 && (
              <button
                type="button"
                onClick={toggleAllSections}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {allExpanded ? 'အားလုံးပိတ်ရန်' : 'အားလုံးဖွင့်ရန်'}
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Accordion Content + Support Footer */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {filteredSections.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-6 py-10 text-center space-y-3">
              <Search className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                ရှာဖွေထားသော ခေါင်းစဉ် မတွေ့ရှိပါ
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                အခြားစကားလုံး (ဥပမာ - AI, Offline, Serial Key, Client, Backup) ဖြင့် ထပ်မံရှာကြည့်ပါ။
              </p>
              <button
                type="button"
                onClick={() => setSearch('')}
                className="inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium transition-colors cursor-pointer"
              >
                ရှာဖွေမှု ရှင်းလင်းရန်
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredSections.map((section) => {
                const Icon = ICON_MAP[section.icon];
                const isExpanded = isSearching || Boolean(openIds[section.id]);
                const panelId = `guide-panel-${section.id}`;

                return (
                  <article
                    key={section.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => toggleSection(section.id)}
                      aria-expanded={isExpanded}
                      aria-controls={panelId}
                      className="w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200/80 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">
                            {section.title}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                            {section.subtitle}
                          </p>
                        </div>
                      </div>

                      <ChevronDown
                        className={`w-5 h-5 text-slate-400 dark:text-slate-500 shrink-0 transition-transform duration-200 ${
                          isExpanded ? 'rotate-180 text-emerald-700 dark:text-emerald-400' : ''
                        }`}
                      />
                    </button>

                    {isExpanded && (
                      <div
                        id={panelId}
                        className="px-4 sm:px-5 pb-5 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-4"
                      >
                        {section.subsections.map((sub, subIdx) => (
                          <div key={subIdx} className="space-y-2">
                            <h4 className="text-xs sm:text-sm font-semibold text-emerald-800 dark:text-emerald-400">
                              {sub.heading}
                            </h4>
                            <ul className="space-y-2 pl-1">
                              {sub.steps.map((step, stepIdx) => (
                                <li
                                  key={stepIdx}
                                  className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed"
                                >
                                  <span
                                    className="text-emerald-600 dark:text-emerald-400 font-bold mt-0.5 shrink-0"
                                    aria-hidden="true"
                                  >
                                    •
                                  </span>
                                  <span>{step}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {/* Developer & Support Footer Card */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 font-display">
                ဆက်သွယ်ရန် / နည်းပညာအကူအညီရယူရန် (Developer & Support)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Developed by:{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {SUPPORT_INFO.developer}
                </span>
              </p>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
              {/* Telegram */}
              <div className="py-3 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Send className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Telegram</p>
                    <a
                      href={SUPPORT_INFO.telegramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs sm:text-sm font-semibold text-sky-700 dark:text-sky-400 hover:underline inline-flex items-center gap-1 break-all"
                    >
                      <span>{SUPPORT_INFO.telegramUrl}</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  </div>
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
              <div className="py-3 flex flex-wrap items-center justify-between gap-2.5">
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
                    onClick={() => void handleCopy('phone', SUPPORT_INFO.phone)}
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
              <div className="pt-3 flex flex-wrap items-center justify-between gap-2.5">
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
                    onClick={() => void handleCopy('email', SUPPORT_INFO.email)}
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
            </div>
          </section>
        </div>

        {/* Footer Close Row */}
        <div className="px-5 sm:px-6 py-3.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex justify-end shrink-0 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-slate-900 dark:bg-emerald-700 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-emerald-600 transition-colors cursor-pointer"
          >
            ပိတ်ရန်
          </button>
        </div>
      </div>
    </div>
  );
};
