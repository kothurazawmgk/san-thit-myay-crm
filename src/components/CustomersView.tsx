import React, { useMemo, useState } from 'react';
import {
  CalendarPlus,
  ChevronRight,
  Clock,
  Mail,
  Pencil,
  Phone,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  CHANNEL_LABELS,
  CLIENT_TYPE_LABELS,
  COPY,
  FOLLOWUP_STATUS_LABELS,
  formatLakhs,
  PROPERTY_TYPE_LABELS,
  SOURCE_LABELS,
  STAGE_LABELS,
} from '../lib/i18n';
import { LEAD_STAGES } from '../lib/validation';
import type {
  Customer,
  Followup,
  Language,
  LeadStage,
  Property,
} from '../types/crm';

interface CustomersViewProps {
  lang: Language;
  customers: Customer[];
  properties: Property[];
  followups: Followup[];
  loading: boolean;
  selectedCustomerId: string | null;
  onSelectCustomer: (customer: Customer | null) => void;
  onAddCustomer: () => void;
  onEditCustomer: (customer: Customer) => void;
  onDeleteCustomer: (id: string) => Promise<void>;
  onChangeStage: (id: string, stage: LeadStage) => Promise<void>;
  onScheduleFollowup: (customerId: string) => void;
}

const STAGE_TEXT_COLOR: Record<LeadStage, string> = {
  new: 'text-slate-700 dark:text-slate-300',
  contacted: 'text-sky-700 dark:text-sky-400',
  site_visit: 'text-indigo-700 dark:text-indigo-400',
  negotiation: 'text-amber-700 dark:text-amber-400',
  closed_won: 'text-emerald-700 dark:text-emerald-400',
  co_broker: 'text-teal-700 dark:text-teal-400',
  lost: 'text-slate-400 dark:text-slate-500',
};

export const CustomersView: React.FC<CustomersViewProps> = ({
  lang,
  customers,
  properties,
  followups,
  loading,
  selectedCustomerId,
  onSelectCustomer,
  onAddCustomer,
  onEditCustomer,
  onDeleteCustomer,
  onChangeStage,
  onScheduleFollowup,
}) => {
  const t = COPY[lang];
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<LeadStage | 'all'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (stageFilter !== 'all' && c.stage !== stageFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.email ?? '').toLowerCase().includes(q) ||
        c.preferredTownship.toLowerCase().includes(q) ||
        (c.ward ?? '').toLowerCase().includes(q) ||
        c.notes.toLowerCase().includes(q)
      );
    });
  }, [customers, search, stageFilter]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) ?? null,
    [customers, selectedCustomerId]
  );

  const selectedFollowups = useMemo(() => {
    if (!selectedCustomer) return [];
    return followups
      .filter((f) => f.customerId === selectedCustomer.id)
      .sort((a, b) => b.dueDate.localeCompare(a.dueDate));
  }, [followups, selectedCustomer]);

  const matchedProperties = useMemo(() => {
    if (!selectedCustomer) return [];
    return properties.filter((p) => {
      if (p.status === 'sold') return false;
      const sameType = p.propertyType === selectedCustomer.propertyInterest;
      const budgetFits =
        selectedCustomer.budgetLakhs <= 0 ||
        p.priceLakhs <= selectedCustomer.budgetLakhs * 1.15;
      return sameType && budgetFits;
    });
  }, [properties, selectedCustomer]);

  return (
    <div className="space-y-5">
      {/* Search & Stage Filter Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full min-h-[44px] pl-10 pr-4 py-2 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
          />
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/90 rounded-xl overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setStageFilter('all')}
              className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                stageFilter === 'all'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.all} ({customers.length})
            </button>
            {LEAD_STAGES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStageFilter(st)}
                className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  stageFilter === st
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {STAGE_LABELS[st][lang]}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onAddCustomer}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>{t.addCustomer}</span>
          </button>
        </div>
      </div>

      {/* Populated Table / Mobile List or Empty State */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-12 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-3">
            <p className="text-base font-semibold text-slate-800 dark:text-slate-100">
              {t.noCustomersTitle}
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              {t.noCustomersDesc}
            </p>
            <button
              type="button"
              onClick={onAddCustomer}
              className="mt-2 inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 transition-colors cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{t.addCustomer}</span>
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">{t.fieldName}</th>
                    <th className="py-3 px-4">{t.fieldPhone}</th>
                    <th className="py-3 px-4">{t.fieldTownship}</th>
                    <th className="py-3 px-4 text-right">{t.fieldBudget}</th>
                    <th className="py-3 px-4">{t.fieldStage}</th>
                    <th className="py-3 px-4">{t.fieldNextFollowup}</th>
                    <th className="py-3 px-4 text-right">Sync</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {filtered.map((c) => (
                    <tr
                      key={c.id}
                      onClick={() => onSelectCustomer(c)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">{c.name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {CLIENT_TYPE_LABELS[c.clientType][lang]} · {PROPERTY_TYPE_LABELS[c.propertyInterest][lang]}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                        <p>{c.phone}</p>
                        {c.email && (
                          <p className="font-sans text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 max-w-[180px] truncate">
                            {c.email}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300 max-w-[200px]">
                        <p className="truncate">{c.preferredTownship || '—'}</p>
                        {c.ward && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                            {c.ward}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs font-medium text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                        {formatLakhs(c.budgetLakhs, lang)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`text-xs font-semibold ${STAGE_TEXT_COLOR[c.stage]}`}>
                          {STAGE_LABELS[c.stage][lang]}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                        {c.nextFollowupDate || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-right text-xs whitespace-nowrap">
                        {c.hasPendingWrites ? (
                          <span className="text-amber-700 dark:text-amber-400 font-medium">
                            {t.syncPending}
                          </span>
                        ) : c.isLocalOnly ? (
                          <span className="text-slate-500 dark:text-slate-400">
                            {t.syncOfflineLocal}
                          </span>
                        ) : (
                          <span className="text-emerald-700 dark:text-emerald-400">
                            {t.syncSynced}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Touch Rows */}
            <ul className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => onSelectCustomer(c)}
                    className="w-full px-4 py-4 flex items-center justify-between gap-3 text-left active:bg-slate-50 dark:active:bg-slate-800 cursor-pointer"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {c.name}
                        </p>
                        {c.hasPendingWrites && (
                          <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        <span className="font-mono tabular-nums">{c.phone}</span> ·{' '}
                        {[c.preferredTownship, c.ward].filter(Boolean).join(', ') || '—'}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        <span className={`font-semibold ${STAGE_TEXT_COLOR[c.stage]}`}>
                          {STAGE_LABELS[c.stage][lang]}
                        </span>
                        <span className="text-slate-300 dark:text-slate-600 mx-1.5">·</span>
                        <span className="font-mono tabular-nums">
                          {formatLakhs(c.budgetLakhs, lang)}
                        </span>
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {/* Customer Detail Drawer */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 dark:bg-slate-950/75 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 h-full overflow-y-auto border-l border-slate-200 dark:border-slate-800 flex flex-col">
            <div className="sticky top-0 z-10 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
                  {selectedCustomer.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {CLIENT_TYPE_LABELS[selectedCustomer.clientType][lang]} ·{' '}
                  {SOURCE_LABELS[selectedCustomer.source][lang]}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectCustomer(null)}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label={t.close}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 flex-1">
              {/* Quick Actions */}
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={`tel:${selectedCustomer.phone.replace(/[^0-9+]/g, '')}`}
                  className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800 transition-colors"
                >
                  <Phone className="w-4 h-4" />
                  <span>{selectedCustomer.phone}</span>
                </a>
                {selectedCustomer.email && (
                  <a
                    href={`mailto:${selectedCustomer.email}`}
                    className="inline-flex items-center gap-2 min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                  >
                    <Mail className="w-4 h-4" />
                    <span>Email</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => onScheduleFollowup(selectedCustomer.id)}
                  className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <CalendarPlus className="w-4 h-4" />
                  <span>{t.addFollowup}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onEditCustomer(selectedCustomer)}
                  className="inline-flex items-center gap-1.5 min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>{t.edit}</span>
                </button>
              </div>

              {/* Pipeline Stage Selector */}
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t.fieldStage}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {LEAD_STAGES.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => void onChangeStage(selectedCustomer.id, st)}
                      className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        selectedCustomer.stage === st
                          ? 'bg-slate-900 dark:bg-emerald-700 text-white border-slate-900 dark:border-emerald-700'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      {STAGE_LABELS[st][lang]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Customer Info Grid */}
              <dl className="grid grid-cols-2 gap-4 py-4 border-y border-slate-100 dark:border-slate-800 text-sm">
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">{t.fieldBudget}</dt>
                  <dd className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {formatLakhs(selectedCustomer.budgetLakhs, lang)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">
                    {t.fieldPropertyInterest}
                  </dt>
                  <dd className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">
                    {PROPERTY_TYPE_LABELS[selectedCustomer.propertyInterest][lang]}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">{t.fieldTownship}</dt>
                  <dd className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">
                    {selectedCustomer.preferredTownship || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">{t.fieldWard}</dt>
                  <dd className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">
                    {selectedCustomer.ward || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">{t.fieldEmail}</dt>
                  <dd className="mt-0.5 text-slate-800 dark:text-slate-200 break-all">
                    {selectedCustomer.email ? (
                      <a
                        href={`mailto:${selectedCustomer.email}`}
                        className="text-emerald-700 dark:text-emerald-400 hover:underline"
                      >
                        {selectedCustomer.email}
                      </a>
                    ) : (
                      '—'
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">{t.fieldSecondary}</dt>
                  <dd className="mt-0.5 text-slate-800 dark:text-slate-200 break-words">
                    {selectedCustomer.secondaryContact || '—'}
                  </dd>
                </div>
              </dl>

              {/* Notes */}
              {selectedCustomer.notes && (
                <div className="space-y-1.5">
                  <h4 className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {t.fieldNotes}
                  </h4>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                    {selectedCustomer.notes}
                  </p>
                </div>
              )}

              {/* Matched Properties */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t.matchedProperties} ({matchedProperties.length})
                </h4>
                {matchedProperties.length === 0 ? (
                  <p className="text-xs text-slate-400 dark:text-slate-500">
                    {lang === 'my'
                      ? 'ဘတ်ဂျက်နှင့် ကိုက်ညီသော အိမ်ခြံမြေ မတွေ့သေးပါ။'
                      : 'No available properties currently match this budget and category.'}
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
                    {matchedProperties.slice(0, 3).map((p) => (
                      <li key={p.id} className="px-3.5 py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {p.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {p.township} · {p.areaSize || '—'}
                          </p>
                        </div>
                        <span className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                          {formatLakhs(p.priceLakhs, lang)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Follow-up Timeline */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t.followupHistory} ({selectedFollowups.length})
                </h4>
                {selectedFollowups.length === 0 ? (
                  <p className="text-xs text-slate-400 dark:text-slate-500">{t.noFollowupsTitle}</p>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
                    {selectedFollowups.map((f) => (
                      <li key={f.id} className="px-3.5 py-3 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                            {f.dueDate}
                          </span>
                          <span
                            className={`font-medium ${
                              f.status === 'completed'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : f.status === 'cancelled'
                                ? 'text-slate-400 dark:text-slate-500'
                                : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {CHANNEL_LABELS[f.channel][lang]} · {FOLLOWUP_STATUS_LABELS[f.status][lang]}
                          </span>
                        </div>
                        <p className="text-sm text-slate-800 dark:text-slate-200">{f.summary}</p>
                        {f.outcomeNote && (
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {f.outcomeNote}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Danger Zone Delete */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                {confirmDeleteId === selectedCustomer.id ? (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-rose-700 dark:text-rose-400 font-medium">
                      {t.confirmDelete}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeleteCustomer(selectedCustomer.id);
                          setConfirmDeleteId(null);
                          onSelectCustomer(null);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium hover:bg-rose-700 cursor-pointer"
                      >
                        {t.delete}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {t.cancel}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(selectedCustomer.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-400 hover:text-rose-800 dark:hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t.delete}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
