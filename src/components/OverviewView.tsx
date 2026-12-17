import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Banknote,
  Building2,
  CalendarClock,
  Check,
  Phone,
  Plus,
  Users,
} from 'lucide-react';
import {
  CHANNEL_LABELS,
  CLIENT_TYPE_LABELS,
  COPY,
  formatLakhs,
  LISTING_MODE_LABELS,
  PROPERTY_TYPE_LABELS,
  STAGE_LABELS,
} from '../lib/i18n';
import { LEAD_STAGES, getTodayISO } from '../lib/validation';
import type {
  ActiveTab,
  Customer,
  Followup,
  Language,
  LeadStage,
  Property,
} from '../types/crm';

interface OverviewViewProps {
  lang: Language;
  customers: Customer[];
  properties: Property[];
  followups: Followup[];
  loading: boolean;
  onNavigate: (tab: ActiveTab) => void;
  onAddFollowup: (customerId?: string) => void;
  onSelectCustomer: (customer: Customer) => void;
  onCompleteFollowup: (id: string, note: string) => Promise<void>;
}

const STAGE_BAR_COLORS: Record<LeadStage, string> = {
  new: 'bg-slate-500 dark:bg-slate-400',
  contacted: 'bg-sky-600 dark:bg-sky-500',
  site_visit: 'bg-indigo-600 dark:bg-indigo-500',
  negotiation: 'bg-amber-600 dark:bg-amber-500',
  closed_won: 'bg-emerald-600 dark:bg-emerald-500',
  co_broker: 'bg-teal-600 dark:bg-teal-500',
  lost: 'bg-slate-300 dark:bg-slate-600',
};

export const OverviewView: React.FC<OverviewViewProps> = ({
  lang,
  customers,
  properties,
  followups,
  loading,
  onNavigate,
  onAddFollowup,
  onSelectCustomer,
  onCompleteFollowup,
}) => {
  const t = COPY[lang];
  const today = getTodayISO();
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [outcomeDraft, setOutcomeDraft] = useState('');

  const dueFollowups = useMemo(() => {
    return followups
      .filter((f) => f.status === 'pending' && f.dueDate <= today)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [followups, today]);

  const availableProperties = useMemo(
    () => properties.filter((p) => p.status === 'available'),
    [properties]
  );

  const pipelineValueLakhs = useMemo(
    () =>
      customers
        .filter((c) => c.stage !== 'lost')
        .reduce((sum, c) => sum + (Number(c.budgetLakhs) || 0), 0),
    [customers]
  );

  const stageCounts = useMemo(() => {
    const counts: Record<LeadStage, number> = {
      new: 0,
      contacted: 0,
      site_visit: 0,
      negotiation: 0,
      closed_won: 0,
      co_broker: 0,
      lost: 0,
    };
    for (const c of customers) {
      counts[c.stage] = (counts[c.stage] || 0) + 1;
    }
    return counts;
  }, [customers]);

  const customerById = useMemo(() => {
    const map = new Map<string, Customer>();
    for (const c of customers) map.set(c.id, c);
    return map;
  }, [customers]);

  const handleConfirmComplete = async (id: string) => {
    await onCompleteFollowup(id, outcomeDraft);
    setCompletingId(null);
    setOutcomeDraft('');
  };

  const pendingFollowupsCount = useMemo(
    () => followups.filter((f) => f.status === 'pending').length,
    [followups]
  );

  return (
    <div className="space-y-5">
      {/* Row 1: Prominent Hero 4-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('customers')}
          className="group h-full min-h-[168px] xl:min-h-[188px] flex flex-col justify-between text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xs hover:shadow-md hover:border-emerald-300 dark:hover:border-emerald-700/80 transition-all duration-200 cursor-pointer"
        >
          <div className="flex items-start justify-between gap-3 w-full">
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-300 leading-snug">
              {t.kpiLeads}
            </p>
            <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <p className="mt-4 text-4xl sm:text-5xl font-extrabold text-slate-900 dark:text-white tabular-nums font-display tracking-tight leading-none">
            {loading ? '—' : customers.length}
          </p>
          <div className="mt-5 pt-3.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 w-full">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums truncate">
              {lang === 'my'
                ? `အရောင်းအဝယ်ပြီး ${stageCounts.closed_won} ဦး`
                : `${stageCounts.closed_won} closed won`}
            </span>
            <ArrowRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors shrink-0" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('followups')}
          className="group h-full min-h-[168px] xl:min-h-[188px] flex flex-col justify-between text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xs hover:shadow-md hover:border-rose-300 dark:hover:border-rose-700/80 transition-all duration-200 cursor-pointer"
        >
          <div className="flex items-start justify-between gap-3 w-full">
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-300 leading-snug">
              {t.kpiDueToday}
            </p>
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                dueFollowups.length > 0
                  ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              <CalendarClock className="w-5 h-5" />
            </div>
          </div>
          <p
            className={`mt-4 text-4xl sm:text-5xl font-extrabold tabular-nums font-display tracking-tight leading-none ${
              dueFollowups.length > 0
                ? 'text-rose-700 dark:text-rose-400'
                : 'text-slate-900 dark:text-white'
            }`}
          >
            {loading ? '—' : dueFollowups.length}
          </p>
          <div className="mt-5 pt-3.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 w-full">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums truncate">
              {lang === 'my'
                ? `စုစုပေါင်း ဆက်သွယ်ရန် ${pendingFollowupsCount} ခု`
                : `${pendingFollowupsCount} pending total`}
            </span>
            <ArrowRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-rose-700 dark:group-hover:text-rose-400 transition-colors shrink-0" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('properties')}
          className="group h-full min-h-[168px] xl:min-h-[188px] flex flex-col justify-between text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xs hover:shadow-md hover:border-sky-300 dark:hover:border-sky-700/80 transition-all duration-200 cursor-pointer"
        >
          <div className="flex items-start justify-between gap-3 w-full">
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-300 leading-snug">
              {t.kpiProperties}
            </p>
            <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-400 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
          </div>
          <p className="mt-4 text-4xl sm:text-5xl font-extrabold text-slate-900 dark:text-white tabular-nums font-display tracking-tight leading-none">
            {loading ? '—' : availableProperties.length}
          </p>
          <div className="mt-5 pt-3.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 w-full">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums truncate">
              {lang === 'my'
                ? `စာရင်းစုစုပေါင်း ${properties.length} ခု`
                : `${properties.length} listed total`}
            </span>
            <ArrowRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-sky-700 dark:group-hover:text-sky-400 transition-colors shrink-0" />
          </div>
        </button>

        <div className="h-full min-h-[168px] xl:min-h-[188px] flex flex-col justify-between bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xs">
          <div className="flex items-start justify-between gap-3 w-full">
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-300 leading-snug">
              {t.kpiPipeline}
            </p>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Banknote className="w-5 h-5" />
            </div>
          </div>
          <p className="mt-4 text-3xl sm:text-4xl xl:text-[42px] font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums font-display tracking-tight leading-none truncate">
            {loading
              ? '—'
              : new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(
                  pipelineValueLakhs
                )}
          </p>
          <div className="mt-5 pt-3.5 border-t border-slate-100 dark:border-slate-800/80 w-full">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate block">
              {lang === 'my' ? 'မြန်မာကျပ် သိန်း (ခန့်မှန်း)' : 'MMK Lakhs active demand'}
            </span>
          </div>
        </div>
      </section>

      {/* Row 2: Compact 2-Column Split (Follow-up Queue + Sales Pipeline Breakdown) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 xl:gap-5 items-stretch">
        {/* Left 7 cols: Due & Overdue Follow-up Queue */}
        <section className="lg:col-span-7 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-4 py-3 min-h-[48px] border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {t.todaysFollowups}
            </h2>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onAddFollowup()}
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.addFollowup}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('followups')}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap cursor-pointer"
              >
                <span>{t.viewAll}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {loading ? (
            <div className="flex-1 p-4 space-y-2.5">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-12 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : dueFollowups.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center px-5 py-8 text-center space-y-2.5">
              <CalendarClock className="w-7 h-7 text-slate-300 dark:text-slate-600" />
              <div className="space-y-1">
                <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  {lang === 'my'
                    ? 'ယနေ့အတွက် ကျန်ရှိနေသော Follow-up မရှိပါ'
                    : 'All caught up for today'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
                  {t.noFollowupsDesc}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onAddFollowup()}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.addFollowup}</span>
              </button>
            </div>
          ) : (
            <ul className="flex-1 divide-y divide-slate-100 dark:divide-slate-800">
              {dueFollowups.slice(0, 5).map((item) => {
                const isOverdue = item.dueDate < today;
                const customer = customerById.get(item.customerId);
                const isCompleting = completingId === item.id;

                return (
                  <li key={item.id} className="px-4 py-3 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => customer && onSelectCustomer(customer)}
                            className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors text-left cursor-pointer"
                          >
                            {item.customerName}
                          </button>
                          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span
                            className={`text-[11px] font-medium tabular-nums ${
                              isOverdue
                                ? 'text-rose-700 dark:text-rose-400'
                                : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {isOverdue ? t.overdue : t.today} ({item.dueDate})
                          </span>
                          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {CHANNEL_LABELS[item.channel][lang]}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                          {item.summary}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {customer?.phone && (
                          <a
                            href={`tel:${customer.phone.replace(/[^0-9+]/g, '')}`}
                            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                            aria-label={t.callNow}
                            title={customer.phone}
                          >
                            <Phone className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setCompletingId(isCompleting ? null : item.id);
                            setOutcomeDraft('');
                          }}
                          className="min-h-[36px] px-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-[11px] font-medium inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                          <span>{t.markDone}</span>
                        </button>
                      </div>
                    </div>

                    {isCompleting && (
                      <div className="flex flex-col sm:flex-row gap-2 pt-1">
                        <input
                          type="text"
                          value={outcomeDraft}
                          onChange={(e) => setOutcomeDraft(e.target.value)}
                          placeholder={t.outcomePlaceholder}
                          maxLength={800}
                          className="flex-1 min-h-[36px] px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
                        />
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleConfirmComplete(item.id)}
                            className="min-h-[36px] px-3.5 rounded-xl bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800 whitespace-nowrap cursor-pointer"
                          >
                            {t.save}
                          </button>
                          <button
                            type="button"
                            onClick={() => setCompletingId(null)}
                            className="min-h-[36px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                          >
                            {t.cancel}
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Right 5 cols: Compact Pipeline Breakdown */}
        <section className="lg:col-span-5 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-4 py-3 min-h-[48px] border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {t.pipelineBreakdown}
            </h2>
            <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
              {loading
                ? '—'
                : lang === 'my'
                ? `${customers.length} ဦး`
                : `${customers.length} total`}
            </span>
          </div>

          <div className="flex-1 p-4 flex flex-col justify-between gap-2.5">
            {LEAD_STAGES.map((stage) => {
              const count = stageCounts[stage];
              const pct = customers.length > 0 ? Math.round((count / customers.length) * 100) : 0;
              return (
                <div key={stage} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-medium text-slate-700 dark:text-slate-300 truncate">
                      {STAGE_LABELS[stage][lang]}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                      {count} · {pct}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-200 ${STAGE_BAR_COLORS[stage]}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Row 3: Compact 50/50 Split (Recent Leads + Available Properties) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 xl:gap-5 items-stretch">
        {/* Recent Leads */}
        <section className="lg:col-span-6 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-4 py-3 min-h-[48px] border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {t.recentLeads}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('customers')}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{t.viewAll}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {loading ? (
            <div className="flex-1 p-4 space-y-2.5">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-10 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : customers.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center px-5 py-8 text-center space-y-2">
              <Users className="w-6 h-6 text-slate-300 dark:text-slate-600" />
              <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
                {t.noCustomersTitle}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('customers')}
                className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                {lang === 'my' ? 'ဖောက်သည်များအခန်း ကြည့်ရန်' : 'View Customers'}
              </button>
            </div>
          ) : (
            <ul className="flex-1 divide-y divide-slate-100 dark:divide-slate-800">
              {customers.slice(0, 4).map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => onSelectCustomer(c)}
                    className="w-full px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-slate-900 dark:text-slate-100 truncate">
                        {c.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {CLIENT_TYPE_LABELS[c.clientType][lang]} ·{' '}
                        {[c.preferredTownship, c.ward].filter(Boolean).join(', ') || '—'}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[11px] font-mono font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                        {formatLakhs(c.budgetLakhs, lang)}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {STAGE_LABELS[c.stage][lang]}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Available Properties Snapshot */}
        <section className="lg:col-span-6 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-4 py-3 min-h-[48px] border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {t.kpiProperties}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('properties')}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{t.viewAll}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {loading ? (
            <div className="flex-1 p-4 space-y-2.5">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-10 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : availableProperties.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center px-5 py-8 text-center space-y-2">
              <Building2 className="w-6 h-6 text-slate-300 dark:text-slate-600" />
              <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
                {t.noPropertiesTitle}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('properties')}
                className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                {t.addProperty}
              </button>
            </div>
          ) : (
            <ul className="flex-1 divide-y divide-slate-100 dark:divide-slate-800">
              {availableProperties.slice(0, 4).map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate('properties')}
                    className="w-full px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-slate-900 dark:text-slate-100 truncate">
                        {p.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {[p.propertyCode, PROPERTY_TYPE_LABELS[p.propertyType][lang], p.township]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[11px] font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {formatLakhs(p.priceLakhs, lang)}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {LISTING_MODE_LABELS[p.listingMode][lang]}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
