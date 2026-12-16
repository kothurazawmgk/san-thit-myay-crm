import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  FileText,
  Loader2,
  RefreshCw,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import {
  COPY,
  FACING_LABELS,
  formatLakhs,
  LAND_TYPE_LABELS,
  LISTING_MODE_LABELS,
  PROPERTY_TYPE_LABELS,
} from '../lib/i18n';
import { buildOfflineAdCopy } from '../lib/offlineAdTemplate';
import type { Language, Property, TeamMember } from '../types/crm';

export type AdCopyLanguage = 'my' | 'en' | 'bilingual';
export type AdCopyTone = 'professional' | 'urgent' | 'friendly';

interface AdCopyModalProps {
  open: boolean;
  lang: Language;
  isOnline: boolean;
  property: Property | null;
  agencyName: string;
  teamMembers: TeamMember[];
  onClose: () => void;
}

export const AdCopyModal: React.FC<AdCopyModalProps> = ({
  open,
  lang,
  isOnline,
  property,
  agencyName,
  teamMembers,
  onClose,
}) => {
  const t = COPY[lang];
  const [adLang, setAdLang] = useState<AdCopyLanguage>('my');
  const [tone, setTone] = useState<AdCopyTone>('professional');
  const [adCopy, setAdCopy] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{
    message: string;
    detail?: string;
    showOfflineTip?: boolean;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [variationCount, setVariationCount] = useState(0);
  const [offlineVariation, setOfflineVariation] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  // Reset modal state whenever opened for a property
  useEffect(() => {
    if (!open) {
      abortRef.current?.abort();
      abortRef.current = null;
      return;
    }
    setAdLang('my');
    setTone('professional');
    setAdCopy('');
    setError(null);
    setLoading(false);
    setCopied(false);
    setVariationCount(0);
    setOfflineVariation(0);
  }, [open, property?.id]);

  // Cleanup copy feedback timer on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Resolve agency contact from the team member who recorded the property (never leaking seller private phone)
  const agencyContact = useMemo(() => {
    if (!property) return { name: '', phone: '' };
    const matched =
      teamMembers.find(
        (m) => property.recordedByMemberId && m.id === property.recordedByMemberId
      ) ??
      teamMembers.find(
        (m) =>
          property.recordedBy &&
          m.name.trim().toLowerCase() === property.recordedBy.trim().toLowerCase()
      );
    return {
      name: matched?.name || property.recordedBy || '',
      phone: matched?.phone || '',
    };
  }, [property, teamMembers]);

  if (!open || !property) return null;

  const handleGenerateOffline = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
    setError(null);
    setCopied(false);

    const formatted = buildOfflineAdCopy({
      property,
      language: adLang,
      tone,
      agencyName,
      contactName: agencyContact.name,
      contactPhone: agencyContact.phone,
      variationIndex: offlineVariation,
    });
    setAdCopy(formatted);
    setOfflineVariation((prev) => prev + 1);
  };

  const handleGenerate = async (isRegenerate: boolean) => {
    if (!isOnline) {
      setError({ message: t.adCopyOfflineNotice, showOfflineTip: true });
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const nextVariation = isRegenerate ? variationCount + 1 : 0;
    setVariationCount(nextVariation);
    setLoading(true);
    setError(null);
    setCopied(false);

    try {
      const propertyTypeLabel = `${PROPERTY_TYPE_LABELS[property.propertyType].my} (${PROPERTY_TYPE_LABELS[property.propertyType].en})`;
      const listingModeLabel = `${LISTING_MODE_LABELS[property.listingMode].my} (${LISTING_MODE_LABELS[property.listingMode].en})`;
      const landTypeLabel = property.landType
        ? `${LAND_TYPE_LABELS[property.landType].my} (${LAND_TYPE_LABELS[property.landType].en})`
        : '';
      const facingLabel = property.facing
        ? `${FACING_LABELS[property.facing].my} (${FACING_LABELS[property.facing].en})`
        : '';

      const res = await fetch('/api/ai/generate-ad-copy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          property: {
            title: property.title,
            propertyCode: property.propertyCode,
            propertyTypeLabel,
            listingModeLabel,
            priceLakhs: property.priceLakhs,
            pricePerSqft: property.pricePerSqft,
            township: property.township,
            ward: property.ward,
            mapAddress: property.mapAddress,
            areaSize: property.areaSize,
            squareFeet: property.squareFeet,
            bedrooms: property.bedrooms,
            landTypeLabel,
            facingLabel,
            description: property.description,
          },
          options: {
            language: adLang,
            tone,
            variationHint: isRegenerate ? String(nextVariation) : '',
          },
          agency: {
            name: agencyName,
            contactName: agencyContact.name,
            contactPhone: agencyContact.phone,
          },
        }),
      });

      const contentType = res.headers.get('content-type') ?? '';
      let data: { adCopy?: string; error?: string; detail?: string; code?: string } = {};
      let rawText = '';

      if (contentType.includes('application/json')) {
        data = (await res.json().catch(() => ({}))) as typeof data;
      } else {
        rawText = (await res.text().catch(() => '')).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      }

      if (!res.ok) {
        const primaryMessage =
          data.error ||
          (res.status === 404
            ? lang === 'my'
              ? 'AI ကြော်ငြာ API လမ်းကြောင်း (/api/ai/generate-ad-copy) မတွေ့ရှိပါ။'
              : 'AI Ad Copy API endpoint (/api/ai/generate-ad-copy) was not found.'
            : res.status === 504
            ? lang === 'my'
              ? 'ဆာဗာ တုံ့ပြန်ချိန် ကျော်လွန်သွားပါသည်။ ထပ်မံကြိုးစားကြည့်ပါ။'
              : 'The AI request timed out. Please try again.'
            : lang === 'my'
            ? 'ကြော်ငြာစာသား ဖန်တီးရာတွင် အမှားအယွင်း ဖြစ်ပေါ်ခဲ့ပါသည်။ ထပ်မံကြိုးစားကြည့်ပါ။'
            : 'Failed to generate ad copy. Please try again.');

        const detailText =
          data.detail ||
          `HTTP ${res.status} ${res.statusText || ''}${rawText ? ` — ${rawText.slice(0, 180)}` : ''}`.trim();

        setError({
          message: primaryMessage,
          detail: detailText,
          showOfflineTip: true,
        });
        return;
      }

      if (!data.adCopy) {
        setError({
          message:
            lang === 'my'
              ? 'AI မှ စာသားမရရှိပါ။ ထပ်မံကြိုးစားကြည့်ပါ။'
              : 'No ad copy was returned. Please try again.',
          detail: 'HTTP 200 — Empty response body.',
          showOfflineTip: true,
        });
        return;
      }

      setAdCopy(data.adCopy);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      const detail = err instanceof Error ? err.message : String(err);
      setError({
        message:
          lang === 'my'
            ? 'ကွန်ရက် သို့မဟုတ် AI ဆာဗာသို့ ချိတ်ဆက်မရပါ။'
            : 'Unable to reach the AI service.',
        detail,
        showOfflineTip: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!adCopy.trim()) return;
    let didCopy = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(adCopy);
        didCopy = true;
      }
    } catch {
      // Fallback below
    }

    if (!didCopy) {
      try {
        const temp = document.createElement('textarea');
        temp.value = adCopy;
        temp.setAttribute('readonly', '');
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.appendChild(temp);
        temp.select();
        didCopy = document.execCommand('copy');
        document.body.removeChild(temp);
      } catch {
        didCopy = false;
      }
    }

    if (didCopy) {
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2500);
    }
  };

  const languageOptions: Array<{ value: AdCopyLanguage; label: string }> = [
    { value: 'my', label: t.adCopyLangMy },
    { value: 'en', label: t.adCopyLangEn },
    { value: 'bilingual', label: t.adCopyLangBilingual },
  ];

  const toneOptions: Array<{ value: AdCopyTone; label: string }> = [
    { value: 'professional', label: t.adCopyToneProfessional },
    { value: 'urgent', label: t.adCopyToneUrgent },
    { value: 'friendly', label: t.adCopyToneFriendly },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 dark:bg-slate-950/75 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ad-copy-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200/80 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3
                id="ad-copy-modal-title"
                className="text-base font-bold text-slate-900 dark:text-slate-100 truncate"
              >
                {t.adCopyModalTitle}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {t.adCopyModalSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
            aria-label={t.close}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto">
          {/* Auto-loaded Property Snapshot (unboxed clean metadata) */}
          <div className="p-4 rounded-xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                {property.propertyCode && (
                  <span className="font-mono text-xs text-emerald-700 dark:text-emerald-400 mr-2">
                    {property.propertyCode}
                  </span>
                )}
                {property.title}
              </p>
              <span className="text-sm font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 shrink-0">
                {formatLakhs(property.priceLakhs, lang)}
              </span>
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-300 flex items-center flex-wrap gap-x-2 gap-y-1">
              <span>{LISTING_MODE_LABELS[property.listingMode][lang]}</span>
              <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
              <span>{PROPERTY_TYPE_LABELS[property.propertyType][lang]}</span>
              {property.township && (
                <>
                  <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                  <span>
                    {property.township}
                    {property.ward ? `, ${property.ward}` : ''}
                  </span>
                </>
              )}
              {(property.areaSize || property.squareFeet) && (
                <>
                  <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {property.areaSize || property.squareFeet}
                  </span>
                </>
              )}
              {property.landType && (
                <>
                  <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                  <span>{LAND_TYPE_LABELS[property.landType][lang]}</span>
                </>
              )}
            </div>
          </div>

          {/* Offline warning */}
          {!isOnline && (
            <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 text-xs font-medium text-amber-800 dark:text-amber-300 flex items-start gap-2">
              <WifiOff className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p>{t.adCopyOfflineNotice}</p>
                <p className="text-[11px] font-normal text-amber-700 dark:text-amber-300/90">
                  {t.adCopyNetworkFallbackTip}
                </p>
              </div>
            </div>
          )}

          {/* Customization Controls */}
          <div className="space-y-4">
            {/* Language Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                {t.adCopyLanguageLabel}
              </label>
              <div
                className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200/70 dark:border-slate-700/70"
                role="group"
                aria-label={t.adCopyLanguageLabel}
              >
                {languageOptions.map((opt) => {
                  const active = adLang === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={loading}
                      onClick={() => setAdLang(opt.value)}
                      aria-pressed={active}
                      className={`min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors truncate cursor-pointer disabled:opacity-60 ${
                        active
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tone Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                {t.adCopyToneLabel}
              </label>
              <div
                className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200/70 dark:border-slate-700/70"
                role="group"
                aria-label={t.adCopyToneLabel}
              >
                {toneOptions.map((opt) => {
                  const active = tone === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={loading}
                      onClick={() => setTone(opt.value)}
                      aria-pressed={active}
                      className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors truncate cursor-pointer disabled:opacity-60 ${
                        active
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Generate, Offline Template & Regenerate Buttons */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={loading || !isOnline}
                onClick={() => void handleGenerate(false)}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <Sparkles className="w-4 h-4 shrink-0" />
                )}
                <span>{loading ? t.adCopyGenerating : t.adCopyGenerateBtn}</span>
              </button>

              <button
                type="button"
                onClick={handleGenerateOffline}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/80 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 text-sm font-semibold hover:bg-emerald-100/80 dark:hover:bg-emerald-900/60 transition-colors whitespace-nowrap cursor-pointer"
              >
                <FileText className="w-4 h-4 shrink-0" />
                <span>{t.adCopyOfflineDraftBtn}</span>
              </button>

              <button
                type="button"
                disabled={loading || !isOnline || !adCopy.trim()}
                onClick={() => void handleGenerate(true)}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <RefreshCw className={`w-4 h-4 shrink-0 ${loading ? 'animate-spin' : ''}`} />
                <span>{t.adCopyRegenerateBtn}</span>
              </button>
            </div>
          </div>

          {/* Error Banner with Specific Diagnostics + Offline Fallback Tip */}
          {error && (
            <div className="px-3.5 py-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="min-w-0 space-y-1.5">
                <p className="font-medium leading-relaxed">{error.message}</p>
                {error.detail && (
                  <p className="font-mono text-[11px] text-rose-600/90 dark:text-rose-300/80 break-words">
                    {error.detail}
                  </p>
                )}
                {error.showOfflineTip && (
                  <p className="pt-0.5 text-xs font-medium text-amber-800 dark:text-amber-300 leading-relaxed">
                    {t.adCopyNetworkFallbackTip}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Output Area: Loading Skeleton or Editable Textarea */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="generated-ad-copy-textarea"
                className="text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                {t.adCopyOutputLabel}
              </label>
              {adCopy && !loading && (
                <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {adCopy.length.toLocaleString()} {t.adCopyCharsUnit}
                </span>
              )}
            </div>

            {loading ? (
              <div
                className="w-full min-h-[240px] p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 space-y-3"
                aria-busy="true"
                aria-live="polite"
              >
                <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  <span>{t.adCopyGenerating}</span>
                </div>
                <div className="space-y-2.5 pt-1 animate-pulse">
                  <div className="h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-3 w-full rounded bg-slate-200/80 dark:bg-slate-800/80" />
                  <div className="h-3 w-5/6 rounded bg-slate-200/80 dark:bg-slate-800/80" />
                  <div className="h-3 w-4/5 rounded bg-slate-200/80 dark:bg-slate-800/80" />
                  <div className="h-3 w-2/3 rounded bg-slate-200/80 dark:bg-slate-800/80" />
                  <div className="pt-2 h-3 w-11/12 rounded bg-slate-200/80 dark:bg-slate-800/80" />
                  <div className="h-3 w-1/2 rounded bg-slate-200/80 dark:bg-slate-800/80" />
                </div>
              </div>
            ) : (
              <textarea
                id="generated-ad-copy-textarea"
                rows={11}
                value={adCopy}
                onChange={(e) => setAdCopy(e.target.value)}
                placeholder={t.adCopyPlaceholder}
                className="w-full px-4 py-3 text-sm leading-relaxed bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500 resize-y"
              />
            )}
          </div>
        </div>

        {/* Footer Actions: Copy Confirmation Toast + Copy & Close */}
        <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0 bg-white dark:bg-slate-900">
          <div className="min-h-[28px] flex items-center" aria-live="polite">
            {copied && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800/70 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{t.adCopyCopiedToast}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {t.close}
            </button>

            <button
              type="button"
              disabled={!adCopy.trim() || loading}
              onClick={() => void handleCopy()}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2 rounded-xl bg-slate-900 dark:bg-emerald-700 text-white text-sm font-semibold hover:bg-slate-800 dark:hover:bg-emerald-800 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{t.adCopyCopiedToast}</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 shrink-0" />
                  <span>{t.adCopyCopyBtn}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
