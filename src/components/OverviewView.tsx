import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Check,
  Database,
  Phone,
  Plus,
  UserPlus,
} from 'lucide-react';
import {
  CHANNEL_LABELS,
  CLIENT_TYPE_LABELS,
  COPY,
  formatLakhs,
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
  onAddCustomer: () => void;
  onAddFollowup: (customerId?: string) => void;
  onSelectCustomer: (customer: Customer) => void;
  onCompleteFollowup: (id: string, note: string) => Promise<void>;
  onLoadSampleData: () => Promise<void>;
}

const STAGE_BAR_COLORS: Record<LeadStage, string> = {
  new: 'bg-slate-500',
  contacted: 'bg-sky-600',
  site_visit: 'bg-indigo-600',
  negotiation: 'bg-amber-600',
  closed_won: 'bg-emerald-600',
  lost: 'bg-slate-300',
};

export const OverviewView: React.FC<OverviewViewProps> = ({
  lang,
  customers,
  properties,
  followups,
  loading,
  onNavigate,
  onAddCustomer,
  onAddFollowup,
  onSelectCustomer,
  onCompleteFollowup,
  onLoadSampleData,
}) => {
  const t = COPY[lang];
  const today = getTodayISO();
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [outcomeDraft, setOutcomeDraft] = useState('');
  const [seeding, setSeeding] = useState(false);

  const dueFollowups = useMemo(() => {
    return followups
      .filter((f) => f.status === 'pending' && f.dueDate <= today)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [followups, today]);

  const availablePropertiesCount = useMemo(
    () => properties.filter((p) => p.status === 'available').length,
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

  const handleLoadSample = async () => {
    setSeeding(true);
    try {
      await onLoadSampleData();
    } finally {
      setSeeding(false);
    }
  };

  const isEmpty = !loading && customers.length === 0 && properties.length === 0;

  return (
    <div className="space-y-8">
      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('customers')}
          className="text-left bg-white border border-slate-200 rounded-2xl p-5 hover:border-slate-300 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500">{t.kpiLeads}</p>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums font-display">
            {loading ? '—' : customers.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {lang === 'my'
              ? `အရောင်းအဝယ်ပြီး ${stageCounts.closed_won} ဦး`
              : `${stageCounts.closed_won} closed won`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('followups')}
          className="text-left bg-white border border-slate-200 rounded-2xl p-5 hover:border-slate-300 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500">{t.kpiDueToday}</p>
          <p
            className={`mt-2 text-2xl sm:text-3xl font-bold tabular-nums font-display ${
              dueFollowups.length > 0 ? 'text-rose-700' : 'text-slate-900'
            }`}
          >
            {loading ? '—' : dueFollowups.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {lang === 'my'
              ? `စုစုပေါင်း ဆက်သွယ်ရန် ${followups.filter((f) => f.status === 'pending').length} ခု`
              : `${followups.filter((f) => f.status === 'pending').length} pending total`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('properties')}
          className="text-left bg-white border border-slate-200 rounded-2xl p-5 hover:border-slate-300 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500">{t.kpiProperties}</p>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums font-display">
            {loading ? '—' : availablePropertiesCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {lang === 'my'
              ? `စာရင်းစုစုပေါင်း ${properties.length} ခု`
              : `${properties.length} listed total`}
          </p>
        </button>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">{t.kpiPipeline}</p>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-emerald-700 tabular-nums font-display truncate">
            {loading
              ? '—'
              : new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(
                  pipelineValueLakhs
                )}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {lang === 'my' ? 'မြန်မာကျပ် သိန်း (ခန့်မှန်း)' : 'MMK Lakhs active demand'}
          </p>
        </div>
      </section>

      {/* First-Time Empty State with Explicit Sample Data Action */}
      {isEmpty && (
        <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-xl">
            <h2 className="text-lg font-semibold text-slate-900">
              {lang === 'my'
                ? 'အိမ်ခြံမြေ CRM စတင်အသုံးပြုရန် အသင့်ဖြစ်ပါပြီ'
                : 'Your Real Estate CRM workspace is ready'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {lang === 'my'
                ? 'ဖောက်သည်အသစ် စတင်ထည့်သွင်းနိုင်သလို ရန်ကုန်အိမ်ခြံမြေ နမူနာဒေတာများထည့်ပြီး Offline နှင့် Cloud Sync စနစ်ကို ချက်ချင်းစမ်းသပ်ကြည့်နိုင်ပါသည်။'
                : 'Add your first buyer or owner lead, or populate realistic Yangon real estate sample records to explore follow-ups, matching, and offline sync.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleLoadSample}
              disabled={seeding}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <Database className="w-4 h-4" />
              <span>{seeding ? '...' : t.loadSample}</span>
            </button>
            <button
              type="button"
              onClick={onAddCustomer}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{t.addCustomer}</span>
            </button>
          </div>
        </section>
      )}

      {/* Main 2-Column Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 cols: Due & Overdue Follow-up Queue */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
            <h2 className="text-base font-semibold text-slate-900">{t.todaysFollowups}</h2>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onAddFollowup()}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.addFollowup}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('followups')}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap cursor-pointer"
              >
                <span>{t.viewAll}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {loading ? (
            <div className="p-5 space-y-4">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-14 rounded-xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : dueFollowups.length === 0 ? (
            <div className="px-5 py-10 text-center space-y-3">
              <CalendarClock className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-medium text-slate-700">
                {lang === 'my'
                  ? 'ယနေ့အတွက် ကျန်ရှိနေသော Follow-up မရှိပါ'
                  : 'All caught up for today'}
              </p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {t.noFollowupsDesc}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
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
                            className="text-sm font-semibold text-slate-900 hover:text-emerald-700 transition-colors text-left cursor-pointer"
                          >
                            {item.customerName}
                          </button>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span
                            className={`text-xs font-medium tabular-nums ${
                              isOverdue ? 'text-rose-700' : 'text-amber-700'
                            }`}
                          >
                            {isOverdue ? t.overdue : t.today} ({item.dueDate})
                          </span>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="text-xs text-slate-500">
                            {CHANNEL_LABELS[item.channel][lang]}
                          </span>
                        </div>
                        <p className="text-sm text-slate-600 leading-snug">{item.summary}</p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {customer?.phone && (
                          <a
                            href={`tel:${customer.phone.replace(/[^0-9+]/g, '')}`}
                            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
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
                          className="min-h-[40px] px-3 rounded-xl bg-emerald-50 text-emerald-800 hover:bg-emerald-100 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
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
                          className="flex-1 min-h-[40px] px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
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
                            className="min-h-[40px] px-3 rounded-xl border border-slate-200 text-slate-600 text-xs font-medium hover:bg-slate-50 whitespace-nowrap cursor-pointer"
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

        {/* Right 5 cols: Pipeline Breakdown + Recent Leads */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">{t.pipelineBreakdown}</h2>
            <div className="space-y-3">
              {LEAD_STAGES.map((stage) => {
                const count = stageCounts[stage];
                const pct = customers.length > 0 ? Math.round((count / customers.length) * 100) : 0;
                return (
                  <div key={stage} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">
                        {STAGE_LABELS[stage][lang]}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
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

          <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">{t.recentLeads}</h2>
              <button
                type="button"
                onClick={() => onNavigate('customers')}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap cursor-pointer"
              >
                <span>{t.viewAll}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            {customers.length === 0 ? (
              <div className="p-5 text-xs text-slate-500">{t.noCustomersTitle}</div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {customers.slice(0, 4).map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => onSelectCustomer(c)}
                      className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{c.name}</p>
                        <p className="text-xs text-slate-500 truncate mt-0.5">
                          {CLIENT_TYPE_LABELS[c.clientType][lang]} ·{' '}
                          {[c.preferredTownship, c.ward].filter(Boolean).join(', ') || '—'}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs font-mono font-medium text-slate-800 tabular-nums">
                          {formatLakhs(c.budgetLakhs, lang)}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {STAGE_LABELS[c.stage][lang]}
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
    </div>
  );
};
