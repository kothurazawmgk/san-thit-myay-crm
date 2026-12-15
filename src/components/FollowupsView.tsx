import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  CalendarPlus,
  Check,
  Clock,
  Lock,
  Phone,
  Trash2,
} from 'lucide-react';
import {
  CHANNEL_LABELS,
  COPY,
  FOLLOWUP_STATUS_LABELS,
} from '../lib/i18n';
import { addDaysISO, getTodayISO } from '../lib/validation';
import type { Customer, Followup, Language, Property } from '../types/crm';

type FollowupFilter = 'overdue' | 'today' | 'upcoming' | 'completed' | 'all';

interface FollowupsViewProps {
  lang: Language;
  followups: Followup[];
  customers: Customer[];
  properties: Property[];
  loading: boolean;
  onAddFollowup: () => void;
  onSelectCustomer: (customer: Customer) => void;
  onCompleteFollowup: (id: string, note: string) => Promise<void>;
  onCancelFollowup: (id: string, note: string) => Promise<void>;
  onRescheduleFollowup: (id: string, dueDate: string) => Promise<void>;
  onDeleteFollowup: (id: string) => Promise<void>;
}

export const FollowupsView: React.FC<FollowupsViewProps> = ({
  lang,
  followups,
  customers,
  properties,
  loading,
  onAddFollowup,
  onSelectCustomer,
  onCompleteFollowup,
  onCancelFollowup,
  onRescheduleFollowup,
  onDeleteFollowup,
}) => {
  const t = COPY[lang];
  const today = getTodayISO();
  const [filter, setFilter] = useState<FollowupFilter>('all');
  const [activeCompleteId, setActiveCompleteId] = useState<string | null>(null);
  const [outcomeNote, setOutcomeNote] = useState('');
  const [activeRescheduleId, setActiveRescheduleId] = useState<string | null>(null);
  const [newDate, setNewDate] = useState(addDaysISO(1));

  const customerMap = useMemo(() => {
    const m = new Map<string, Customer>();
    for (const c of customers) m.set(c.id, c);
    return m;
  }, [customers]);

  const propertyMap = useMemo(() => {
    const m = new Map<string, Property>();
    for (const p of properties) m.set(p.id, p);
    return m;
  }, [properties]);

  const counts = useMemo(() => {
    let overdue = 0;
    let todayCount = 0;
    let upcoming = 0;
    let completed = 0;
    for (const f of followups) {
      if (f.status !== 'pending') {
        completed += 1;
      } else if (f.dueDate < today) {
        overdue += 1;
      } else if (f.dueDate === today) {
        todayCount += 1;
      } else {
        upcoming += 1;
      }
    }
    return { overdue, today: todayCount, upcoming, completed, all: followups.length };
  }, [followups, today]);

  const filtered = useMemo(() => {
    return followups.filter((f) => {
      if (filter === 'overdue') return f.status === 'pending' && f.dueDate < today;
      if (filter === 'today') return f.status === 'pending' && f.dueDate === today;
      if (filter === 'upcoming') return f.status === 'pending' && f.dueDate > today;
      if (filter === 'completed') return f.status !== 'pending';
      return true;
    });
  }, [followups, filter, today]);

  const tabs: Array<{ key: FollowupFilter; label: string; count: number }> = [
    { key: 'all', label: t.all, count: counts.all },
    { key: 'overdue', label: t.overdue, count: counts.overdue },
    { key: 'today', label: t.today, count: counts.today },
    { key: 'upcoming', label: t.upcoming, count: counts.upcoming },
    { key: 'completed', label: t.completed, count: counts.completed },
  ];

  return (
    <div className="space-y-5">
      {/* Segmented Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/90 rounded-xl overflow-x-auto max-w-full">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === tab.key
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label} ({tab.count})
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onAddFollowup}
          disabled={customers.length === 0}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
        >
          <CalendarPlus className="w-4 h-4" />
          <span>{t.addFollowup}</span>
        </button>
      </div>

      {/* List Container */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-3">
            <CalendarClock className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="text-base font-semibold text-slate-800 dark:text-slate-100">
              {t.noFollowupsTitle}
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              {t.noFollowupsDesc}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((item) => {
              const customer = customerMap.get(item.customerId);
              const property = item.propertyId ? propertyMap.get(item.propertyId) : undefined;
              const isOverdue = item.status === 'pending' && item.dueDate < today;
              const isToday = item.status === 'pending' && item.dueDate === today;
              const isLocked = item.status !== 'pending';

              return (
                <li key={item.id} className="p-5 space-y-3">
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex items-center flex-wrap gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => customer && onSelectCustomer(customer)}
                          className="text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                        >
                          {item.customerName}
                        </button>
                        <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                        <span
                          className={`font-mono font-medium tabular-nums ${
                            isOverdue
                              ? 'text-rose-700 dark:text-rose-400'
                              : isToday
                              ? 'text-amber-700 dark:text-amber-400'
                              : item.status === 'completed'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {item.dueDate}
                        </span>
                        <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                        <span className="text-slate-600 dark:text-slate-300">
                          {CHANNEL_LABELS[item.channel][lang]}
                        </span>
                        <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                        <span
                          className={`font-medium ${
                            item.status === 'completed'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : item.status === 'cancelled'
                              ? 'text-slate-400 dark:text-slate-500'
                              : isOverdue
                              ? 'text-rose-700 dark:text-rose-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {isOverdue ? t.overdue : FOLLOWUP_STATUS_LABELS[item.status][lang]}
                        </span>
                        {item.hasPendingWrites && (
                          <>
                            <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-medium">
                              <Clock className="w-3 h-3" />
                              {t.syncPending}
                            </span>
                          </>
                        )}
                      </div>

                      <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                        {item.summary}
                      </p>

                      {property && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {property.title} ({property.township})
                        </p>
                      )}

                      {item.outcomeNote && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-700/80 rounded-lg px-3 py-2">
                          {item.outcomeNote}
                        </p>
                      )}
                    </div>

                    {/* Action Controls */}
                    <div className="flex items-center flex-wrap gap-2 shrink-0">
                      {customer?.phone && (
                        <a
                          href={`tel:${customer.phone.replace(/[^0-9+]/g, '')}`}
                          className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>{t.callNow}</span>
                        </a>
                      )}

                      {!isLocked ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveRescheduleId(null);
                              setActiveCompleteId(activeCompleteId === item.id ? null : item.id);
                              setOutcomeNote('');
                            }}
                            className="min-h-[40px] px-3 rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{t.markDone}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveCompleteId(null);
                              setActiveRescheduleId(activeRescheduleId === item.id ? null : item.id);
                              setNewDate(addDaysISO(1));
                            }}
                            className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium whitespace-nowrap cursor-pointer"
                          >
                            {t.reschedule}
                          </button>
                        </>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1 text-xs text-slate-400 dark:text-slate-500 px-2"
                          title={t.lockedFollowupNote}
                        >
                          <Lock className="w-3.5 h-3.5" />
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => void onDeleteFollowup(item.id)}
                        className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-400 dark:text-slate-500 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
                        aria-label={t.delete}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Inline Complete / Cancel Bar */}
                  {activeCompleteId === item.id && !isLocked && (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={outcomeNote}
                        onChange={(e) => setOutcomeNote(e.target.value)}
                        placeholder={t.outcomePlaceholder}
                        maxLength={800}
                        className="flex-1 min-h-[42px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            await onCompleteFollowup(item.id, outcomeNote);
                            setActiveCompleteId(null);
                          }}
                          className="min-h-[42px] px-4 rounded-xl bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800 whitespace-nowrap cursor-pointer"
                        >
                          {t.completed}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await onCancelFollowup(item.id, outcomeNote);
                            setActiveCompleteId(null);
                          }}
                          className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                        >
                          {t.cancel}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Inline Reschedule Bar */}
                  {activeRescheduleId === item.id && !isLocked && (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
                      <input
                        type="date"
                        value={newDate}
                        onChange={(e) => setNewDate(e.target.value)}
                        className="min-h-[42px] px-3.5 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          if (!newDate) return;
                          await onRescheduleFollowup(item.id, newDate);
                          setActiveRescheduleId(null);
                        }}
                        className="min-h-[42px] px-4 rounded-xl bg-slate-900 dark:bg-emerald-700 text-white text-xs font-medium hover:bg-slate-800 dark:hover:bg-emerald-600 cursor-pointer"
                      >
                        {t.save}
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveRescheduleId(null)}
                        className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {t.cancel}
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
