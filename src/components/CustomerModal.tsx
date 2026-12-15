import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  CLIENT_TYPE_LABELS,
  COPY,
  MYANMAR_TOWNSHIPS,
  PROPERTY_TYPE_LABELS,
  SOURCE_LABELS,
  STAGE_LABELS,
} from '../lib/i18n';
import {
  CLIENT_TYPES,
  FIELD_LIMITS,
  getTodayISO,
  LEAD_SOURCES,
  LEAD_STAGES,
  PROPERTY_CATEGORIES,
  validateCustomerInput,
} from '../lib/validation';
import type { Customer, CustomerInput, Language } from '../types/crm';

interface CustomerModalProps {
  open: boolean;
  lang: Language;
  initialCustomer: Customer | null;
  onClose: () => void;
  onSubmit: (data: CustomerInput) => Promise<void>;
}

function emptyCustomerForm(): CustomerInput {
  return {
    name: '',
    phone: '',
    email: '',
    secondaryContact: '',
    clientType: 'buyer',
    stage: 'new',
    budgetLakhs: 0,
    preferredTownship: '',
    ward: '',
    propertyInterest: 'condo',
    source: 'facebook',
    nextFollowupDate: getTodayISO(),
    notes: '',
  };
}

export const CustomerModal: React.FC<CustomerModalProps> = ({
  open,
  lang,
  initialCustomer,
  onClose,
  onSubmit,
}) => {
  const t = COPY[lang];
  const [form, setForm] = useState<CustomerInput>(emptyCustomerForm);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (initialCustomer) {
      setForm({
        name: initialCustomer.name,
        phone: initialCustomer.phone,
        email: initialCustomer.email ?? '',
        secondaryContact: initialCustomer.secondaryContact,
        clientType: initialCustomer.clientType,
        stage: initialCustomer.stage,
        budgetLakhs: initialCustomer.budgetLakhs,
        preferredTownship: initialCustomer.preferredTownship,
        ward: initialCustomer.ward ?? '',
        propertyInterest: initialCustomer.propertyInterest,
        source: initialCustomer.source,
        nextFollowupDate: initialCustomer.nextFollowupDate,
        notes: initialCustomer.notes,
      });
    } else {
      setForm(emptyCustomerForm());
    }
  }, [open, initialCustomer]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errCode = validateCustomerInput(form);
    if (errCode) {
      setError(
        errCode === 'NAME_REQUIRED'
          ? t.validationName
          : errCode === 'EMAIL_INVALID'
          ? t.validationEmail
          : t.validationPhone
      );
      return;
    }
    setSaving(true);
    try {
      await onSubmit(form);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 dark:bg-slate-950/75 backdrop-blur-xs sm:p-4">
      <div className="w-full sm:max-w-xl bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
            {initialCustomer ? t.edit : t.addCustomer}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label={t.close}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {error && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-xs font-medium text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                {t.fieldName} *
              </label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.DISPLAY_NAME_MAX}
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                {t.fieldPhone} *
              </label>
              <input
                type="tel"
                required
                maxLength={FIELD_LIMITS.PHONE_MAX}
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder="09-xxxxxxxxx"
                className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                {t.fieldClientType}
              </label>
              <select
                value={form.clientType}
                onChange={(e) =>
                  setForm((f) => ({ ...f, clientType: e.target.value as CustomerInput['clientType'] }))
                }
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
              >
                {CLIENT_TYPES.map((ct) => (
                  <option key={ct} value={ct}>
                    {CLIENT_TYPE_LABELS[ct][lang]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                {t.fieldStage}
              </label>
              <select
                value={form.stage}
                onChange={(e) =>
                  setForm((f) => ({ ...f, stage: e.target.value as CustomerInput['stage'] }))
                }
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
              >
                {LEAD_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {STAGE_LABELS[st][lang]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                {t.fieldBudget}
              </label>
              <input
                type="number"
                min={0}
                max={FIELD_LIMITS.BUDGET_MAX}
                step="any"
                value={form.budgetLakhs || ''}
                onChange={(e) =>
                  setForm((f) => ({ ...f, budgetLakhs: Number(e.target.value) || 0 }))
                }
                placeholder="3500"
                className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                {t.fieldPropertyInterest}
              </label>
              <select
                value={form.propertyInterest}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    propertyInterest: e.target.value as CustomerInput['propertyInterest'],
                  }))
                }
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
              >
                {PROPERTY_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {PROPERTY_TYPE_LABELS[cat][lang]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                {t.fieldTownship}
              </label>
              <input
                type="text"
                list="myanmar-townships"
                maxLength={FIELD_LIMITS.TOWNSHIP_MAX}
                value={form.preferredTownship}
                onChange={(e) => setForm((f) => ({ ...f, preferredTownship: e.target.value }))}
                placeholder="ဗဟန်း (Bahan)"
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
              />
              <datalist id="myanmar-townships">
                {MYANMAR_TOWNSHIPS.map((tw) => (
                  <option key={tw} value={tw} />
                ))}
              </datalist>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                {t.fieldWard}
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.WARD_MAX}
                value={form.ward}
                onChange={(e) => setForm((f) => ({ ...f, ward: e.target.value }))}
                placeholder={
                  lang === 'my'
                    ? 'ဥပမာ - ရွှေတောင်ကြား ၁ ရပ်ကွက်'
                    : 'e.g., Golden Valley Ward 1'
                }
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                {t.fieldEmail}
              </label>
              <input
                type="email"
                maxLength={FIELD_LIMITS.EMAIL_MAX}
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="name@example.com"
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                {t.fieldSecondary}
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.SECONDARY_CONTACT_MAX}
                value={form.secondaryContact}
                onChange={(e) => setForm((f) => ({ ...f, secondaryContact: e.target.value }))}
                placeholder="Viber / Telegram"
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                {t.fieldNextFollowup}
              </label>
              <input
                type="date"
                value={form.nextFollowupDate}
                onChange={(e) => setForm((f) => ({ ...f, nextFollowupDate: e.target.value }))}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                {t.fieldSource}
              </label>
              <select
                value={form.source}
                onChange={(e) =>
                  setForm((f) => ({ ...f, source: e.target.value as CustomerInput['source'] }))
                }
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
              >
                {LEAD_SOURCES.map((src) => (
                  <option key={src} value={src}>
                    {SOURCE_LABELS[src][lang]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
              {t.fieldNotes}
            </label>
            <textarea
              rows={3}
              maxLength={FIELD_LIMITS.CUSTOMER_NOTES_MAX}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500 resize-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 transition-colors cursor-pointer disabled:opacity-50"
            >
              {saving ? '...' : t.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
