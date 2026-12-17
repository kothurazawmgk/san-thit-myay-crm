import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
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
    <div className="space-y-6">
      {/* Row 1: Uniform 4-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 xl:gap-4">
        <button
          type="button"
          onClick={() => onNavigate('customers')}
          className="group h-full flex flex-col justify-between text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 xl:p-5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
              {t.kpiLeads}
            </p>
            <ArrowRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors shrink-0" />
          </div>
          <p className="mt-3 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tabular-nums font-display leading-none">
            {loading ? '—' : customers.length}
          </p>
          <p className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400 tabular-nums w-full truncate">
            {lang === 'my'
              ? `အရောင်းအဝယ်ပြီး ${stageCounts.closed_won} ဦး`
              : `${stageCounts.closed_won} closed won`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('followups')}
          className="group h-full flex flex-col justify-between text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 xl:p-5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
              {t.kpiDueToday}
            </p>
            <ArrowRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors shrink-0" />
          </div>
          <p
            className={`mt-3 text-2xl sm:text-3xl font-bold tabular-nums font-display leading-none ${
              dueFollowups.length > 0
                ? 'text-rose-700 dark:text-rose-400'
                : 'text-slate-900 dark:text-slate-100'
            }`}
          >
            {loading ? '—' : dueFollowups.length}
          </p>
          <p className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400 tabular-nums w-full truncate">
            {lang === 'my'
              ? `စုစုပေါင်း ဆက်သွယ်ရန် ${pendingFollowupsCount} ခု`
              : `${pendingFollowupsCount} pending total`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('properties')}
          className="group h-full flex flex-col justify-between text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 xl:p-5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
              {t.kpiProperties}
            </p>
            <ArrowRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors shrink-0" />
          </div>
          <p className="mt-3 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tabular-nums font-display leading-none">
            {loading ? '—' : availableProperties.length}
          </p>
          <p className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400 tabular-nums w-full truncate">
            {lang === 'my'
              ? `စာရင်းစုစုပေါင်း ${properties.length} ခု`
              : `${properties.length} listed total`}
          </p>
        </button>

        <div className="h-full flex flex-col justify-between bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 xl:p-5">
          <div className="flex items-center justify-between gap-2 w-full">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
              {t.kpiPipeline}
            </p>
          </div>
          <p className="mt-3 text-2xl sm:text-3xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums font-display leading-none truncate">
            {loading
              ? '—'
              : new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(
                  pipelineValueLakhs
                )}
          </p>
          <p className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400 w-full truncate">
            {lang === 'my' ? 'မြန်မာကျပ် သိန်း (ခန့်မှန်း)' : 'MMK Lakhs active demand'}
          </p>
        </div>
      </section>

      {/* Row 2: Balanced 2-Column Split (Follow-up Queue + Sales Pipeline Breakdown) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 xl:gap-6 items-stretch">
        {/* Left 7 cols: Due & Overdue Follow-up Queue */}
        <section className="lg:col-span-7 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 min-h-[60px] border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
              {t.todaysFollowups}
            </h2>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onAddFollowup()}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 whitespace-nowrap cursor-pointer"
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
            <div className="flex-1 p-5 space-y-3.5">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-14 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : dueFollowups.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 text-center space-y-3">
              <CalendarClock className="w-8 h-8 text-slate-300 dark:text-slate-600" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  {lang === 'my'
                    ? 'ယနေ့အတွက် ကျန်ရှိနေသော Follow-up မရှိပါ'
                    : 'All caught up for today'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
                  {t.noFollowupsDesc}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onAddFollowup()}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.addFollowup}</span>
              </button>
            </div>
          ) : (
            <ul className="flex-1 divide-y divide-slate-100 dark:divide-slate-800">
              {dueFollowups.slice(0, 6).map((item) => {
                const isOverdue = item.dueDate < today;
                const customer = customerById.get(item.customerId);
                const isCompleting = completingId === item.id;

                return (
                  <li key={item.id} className="px-5 py-4 space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() => customer && onSelectCustomer(customer)}
                            className="text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors text-left cursor-pointer"
                          >
                            {item.customerName}
                          </button>
                          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span
                            className={`text-xs font-medium tabular-nums ${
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
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            {CHANNEL_LABELS[item.channel][lang]}
                          </span>
                        </div>
                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-snug">
                          {item.summary}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {customer?.phone && (
                          <a
                            href={`tel:${customer.phone.replace(/[^0-9+]/g, '')}`}
                            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                            aria-label={t.callNow}
                            title={customer.phone}
                          >
                            <Phone className="w-4 h-4" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setCompletingId(isCompleting ? null : item.id);
                            setOutcomeDraft('');
                          }}
                          className="min-h-[40px] px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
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
                          className="flex-1 min-h-[40px] px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
                        />
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleConfirmComplete(item.id)}
                            className="min-h-[40px] px-4 rounded-xl bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800 whitespace-nowrap cursor-pointer"
                          >
                            {t.save}
                          </button>
                          <button
                            type="button"
                            onClick={() => setCompletingId(null)}
                            className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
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

        {/* Right 5 cols: Pipeline Breakdown */}
        <section className="lg:col-span-5 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 min-h-[60px] border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
              {t.pipelineBreakdown}
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
              {loading
                ? '—'
                : lang === 'my'
                ? `${customers.length} ဦး`
                : `${customers.length} total`}
            </span>
          </div>

          <div className="flex-1 p-5 flex flex-col justify-between gap-3.5">
            {LEAD_STAGES.map((stage) => {
              const count = stageCounts[stage];
              const pct = customers.length > 0 ? Math.round((count / customers.length) * 100) : 0;
              return (
                <div key={stage} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-300 truncate">
                      {STAGE_LABELS[stage][lang]}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                      {count} · {pct}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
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

      {/* Row 3: Symmetric 50/50 Split (Recent Leads + Available Properties) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 xl:gap-6 items-stretch">
        {/* Recent Leads */}
        <section className="lg:col-span-6 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 min-h-[60px] border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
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
            <div className="flex-1 p-5 space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-12 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : customers.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center px-6 py-10 text-center space-y-2.5">
              <Users className="w-7 h-7 text-slate-300 dark:text-slate-600" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                {t.noCustomersTitle}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('customers')}
                className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                {t.addCustomer}
              </button>
            </div>
          ) : (
            <ul className="flex-1 divide-y divide-slate-100 dark:divide-slate-800">
              {customers.slice(0, 5).map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => onSelectCustomer(c)}
                    className="w-full px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {c.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {CLIENT_TYPE_LABELS[c.clientType][lang]} ·{' '}
                        {[c.preferredTownship, c.ward].filter(Boolean).join(', ') || '—'}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-mono font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                        {formatLakhs(c.budgetLakhs, lang)}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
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
          <div className="px-5 py-4 min-h-[60px] border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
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
            <div className="flex-1 p-5 space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-12 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : availableProperties.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center px-6 py-10 text-center space-y-2.5">
              <Building2 className="w-7 h-7 text-slate-300 dark:text-slate-600" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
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
              {availableProperties.slice(0, 5).map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate('properties')}
                    className="w-full px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {p.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {[p.propertyCode, PROPERTY_TYPE_LABELS[p.propertyType][lang], p.township]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {formatLakhs(p.priceLakhs, lang)}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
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
