import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Languages,
  Lock,
  Moon,
  RotateCcw,
  Send,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { COPY } from '../lib/i18n';
import {
  formatDeviceIdInput,
  formatSerialKeyInput,
  generateLicenseKey,
  isValidDeviceId,
  isValidSerialKeyFormat,
  normalizeDeviceId,
  verifyAdminMasterPin,
  verifyLicenseKey,
} from '../lib/licensing';
import type { Language } from '../types/crm';

interface ActivationScreenProps {
  lang: Language;
  theme: 'light' | 'dark';
  brandName: string;
  deviceId: string;
  isActivated: boolean;
  storedLicenseKey: string;
  trialDaysRemaining: number;
  canDismiss: boolean;
  onToggleLanguage: () => void;
  onToggleTheme: () => void;
  onActivated: (licenseKey: string) => void;
  onDismiss?: () => void;
}

const CONTACT_PHONE = '09759320448';
const TELEGRAM_URL = 'https://t.me/kothuramgk';
const CONSECUTIVE_TAP_WINDOW_MS = 2500;
const REQUIRED_TAPS = 5;

export const ActivationScreen: React.FC<ActivationScreenProps> = ({
  lang,
  theme,
  brandName,
  deviceId,
  isActivated,
  storedLicenseKey,
  trialDaysRemaining,
  canDismiss,
  onToggleLanguage,
  onToggleTheme,
  onActivated,
  onDismiss,
}) => {
  const t = COPY[lang];

  // Customer activation state
  const [serialInput, setSerialInput] = useState(() =>
    isActivated && storedLicenseKey ? storedLicenseKey : ''
  );
  const [activationError, setActivationError] = useState<string | null>(null);
  const [activationSuccess, setActivationSuccess] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [copiedDeviceId, setCopiedDeviceId] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  // Hidden 5-tap trigger state (no visible indicator)
  const tapStateRef = useRef<{ count: number; lastTapAt: number }>({ count: 0, lastTapAt: 0 });

  // Admin Master PIN prompt state
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  // Admin Key Generator modal state
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [targetDeviceId, setTargetDeviceId] = useState('');
  const [generatedKey, setGeneratedKey] = useState('');
  const [generatorError, setGeneratorError] = useState<string | null>(null);
  const [generatingKey, setGeneratingKey] = useState(false);
  const [copiedGeneratedKey, setCopiedGeneratedKey] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (generatorOpen) {
        setGeneratorOpen(false);
      } else if (pinModalOpen) {
        setPinModalOpen(false);
        setPinInput('');
        setPinError(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [generatorOpen, pinModalOpen]);

  const handleTitleLogoTap = () => {
    const now = Date.now();
    const elapsed = now - tapStateRef.current.lastTapAt;
    const nextCount = elapsed <= CONSECUTIVE_TAP_WINDOW_MS ? tapStateRef.current.count + 1 : 1;

    if (nextCount >= REQUIRED_TAPS) {
      tapStateRef.current = { count: 0, lastTapAt: 0 };
      setPinInput('');
      setPinError(null);
      setPinModalOpen(true);
      return;
    }

    tapStateRef.current = { count: nextCount, lastTapAt: now };
  };

  const copyTextWithFallback = async (value: string): Promise<boolean> => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(value);
        return true;
      }
    } catch {
      // Fallback below
    }
    try {
      const el = document.createElement('textarea');
      el.value = value;
      el.setAttribute('readonly', '');
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      el.setSelectionRange(0, el.value.length);
      const ok = document.execCommand('copy');
      document.body.removeChild(el);
      return ok;
    } catch {
      return false;
    }
  };

  const handleCopyDeviceId = async () => {
    const ok = await copyTextWithFallback(deviceId);
    if (ok) {
      setCopiedDeviceId(true);
      window.setTimeout(() => setCopiedDeviceId(false), 2000);
    }
  };

  const handleActivateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActivationError(null);
    setActivationSuccess(false);

    const formatted = formatSerialKeyInput(serialInput);
    setSerialInput(formatted);

    if (!isValidSerialKeyFormat(formatted)) {
      setActivationError(t.licenseInvalidFormat);
      return;
    }

    setVerifying(true);
    try {
      const valid = await verifyLicenseKey(deviceId, formatted);
      if (!valid) {
        setActivationError(t.licenseInvalidKey);
        return;
      }
      setActivationSuccess(true);
      onActivated(formatted);
    } finally {
      setVerifying(false);
    }
  };

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyAdminMasterPin(pinInput)) {
      setPinError(t.adminPinInvalid);
      return;
    }
    setPinModalOpen(false);
    setPinInput('');
    setPinError(null);
    setGeneratorError(null);
    setGeneratedKey('');
    setCopiedGeneratedKey(false);
    setGeneratorOpen(true);
  };

  const handleGenerateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneratorError(null);
    setCopiedGeneratedKey(false);

    const normalized = normalizeDeviceId(targetDeviceId);
    if (!isValidDeviceId(normalized)) {
      setGeneratedKey('');
      setGeneratorError(t.adminKeyGenInvalidDevice);
      return;
    }

    setTargetDeviceId(normalized);
    setGeneratingKey(true);
    try {
      const key = await generateLicenseKey(normalized);
      setGeneratedKey(key);
    } catch {
      setGeneratedKey('');
      setGeneratorError(t.adminKeyGenInvalidDevice);
    } finally {
      setGeneratingKey(false);
    }
  };

  const handleCopyGeneratedKey = async () => {
    if (!generatedKey) return;
    const ok = await copyTextWithFallback(generatedKey);
    if (ok) {
      setCopiedGeneratedKey(true);
      window.setTimeout(() => setCopiedGeneratedKey(false), 2000);
    }
  };

  const handleClearGenerator = () => {
    setTargetDeviceId('');
    setGeneratedKey('');
    setGeneratorError(null);
    setCopiedGeneratedKey(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-between p-4 sm:p-6 pt-safe-mobile pb-safe">
      {/* Top Utility Row */}
      <div className="w-full max-w-md mx-auto flex items-center justify-between gap-2">
        {canDismiss && onDismiss ? (
          <button
            type="button"
            onClick={onDismiss}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>{t.licenseBackToCrm}</span>
          </button>
        ) : (
          <div />
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label={theme === 'dark' ? t.themeSwitchToLight : t.themeSwitchToDark}
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-slate-600" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleLanguage}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Languages className="w-4 h-4 shrink-0" />
            <span>{lang === 'my' ? 'English' : 'မြန်မာ'}</span>
          </button>
        </div>
      </div>

      {/* Main Activation Card */}
      <main className="w-full max-w-md mx-auto my-6">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-6 sm:p-8 space-y-6">
          {/* App Title / Logo (5 consecutive taps triggers hidden Admin PIN modal) */}
          <div
            onClick={handleTitleLogoTap}
            className="flex items-center gap-3.5 select-none"
          >
            {!logoFailed ? (
              <img
                src="/icon-192.png"
                alt={brandName}
                referrerPolicy="no-referrer"
                onError={() => setLogoFailed(true)}
                className="w-12 h-12 rounded-2xl border border-slate-200 dark:border-slate-800 object-cover shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-2xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
                <Building2 className="w-6 h-6" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 font-display leading-tight">
                {brandName}
              </h1>
              <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.licenseScreenTitle}
              </p>
            </div>
          </div>

          {/* License Status Summary */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold">
              {isActivated ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  <span className="text-emerald-700 dark:text-emerald-400">
                    {t.licenseStatusActivated}
                  </span>
                </>
              ) : trialDaysRemaining > 0 ? (
                <>
                  <ShieldCheck className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                  <span className="text-amber-700 dark:text-amber-400 tabular-nums">
                    {t.licenseStatusTrialPrefix}: {trialDaysRemaining} {t.licenseStatusTrialSuffix}
                  </span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4 text-rose-700 dark:text-rose-400 shrink-0" />
                  <span className="text-rose-700 dark:text-rose-400">{t.licenseStatusExpired}</span>
                </>
              )}
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {t.licenseScreenDesc}
            </p>
          </div>

          {/* Device ID Readout */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.licenseDeviceIdLabel}
            </label>
            <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <span className="text-sm sm:text-base font-bold font-mono tabular-nums tracking-wider text-slate-900 dark:text-slate-100 select-all">
                {deviceId}
              </span>
              <button
                type="button"
                onClick={() => void handleCopyDeviceId()}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedDeviceId ? (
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
            </div>
          </div>

          {/* Activation Key Entry Form */}
          <form onSubmit={(e) => void handleActivateSubmit(e)} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="activation-key-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                {t.licenseKeyLabel}
              </label>
              <input
                id="activation-key-input"
                type="text"
                value={serialInput}
                onChange={(e) => {
                  setSerialInput(formatSerialKeyInput(e.target.value));
                  setActivationError(null);
                  setActivationSuccess(false);
                }}
                placeholder="XXXX-XXXX-XXXX"
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                maxLength={14}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-base font-mono tabular-nums font-semibold tracking-widest text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
              />
            </div>

            {activationError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-xs text-rose-700 dark:text-rose-300"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{activationError}</span>
              </div>
            )}

            {activationSuccess && (
              <div
                role="status"
                className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 text-xs text-emerald-800 dark:text-emerald-300"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{t.licenseActivatedSuccess}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={verifying}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <KeyRound className="w-4 h-4 shrink-0" />
              <span>{verifying ? t.licenseVerifyingBtn : t.licenseActivateBtn}</span>
            </button>
          </form>

          {/* Support Contact Footer */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5 text-xs text-slate-500 dark:text-slate-400">
            <span>{t.licenseContactSupport}</span>
            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={TELEGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800/70 text-sky-700 dark:text-sky-300 font-semibold hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-colors"
              >
                <Send className="w-3.5 h-3.5 shrink-0" />
                <span>Telegram</span>
              </a>
              <a
                href={`tel:${CONTACT_PHONE}`}
                className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                {CONTACT_PHONE}
              </a>
            </div>
          </div>
        </section>
      </main>

      <div className="h-4" aria-hidden="true" />

      {/* Hidden Step 1: Admin Master PIN Prompt Modal */}
      {pinModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 dark:bg-slate-950/80 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-pin-title"
          onClick={() => {
            setPinModalOpen(false);
            setPinInput('');
            setPinError(null);
          }}
        >
          <div
            className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-5 sm:p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h2
                  id="admin-pin-title"
                  className="text-base font-bold text-slate-900 dark:text-slate-100 font-display"
                >
                  {t.adminPinTitle}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {t.adminPinDesc}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPinModalOpen(false);
                  setPinInput('');
                  setPinError(null);
                }}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label={t.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handlePinSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-master-pin"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-200"
                >
                  {t.adminPinLabel}
                </label>
                <input
                  id="admin-master-pin"
                  type="password"
                  inputMode="numeric"
                  autoFocus
                  autoComplete="off"
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value);
                    setPinError(null);
                  }}
                  placeholder={t.adminPinPlaceholder}
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-base font-mono tabular-nums tracking-widest text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
                />
              </div>

              {pinError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-xs text-rose-700 dark:text-rose-300"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{pinError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setPinModalOpen(false);
                    setPinInput('');
                    setPinError(null);
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {t.adminPinUnlockBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Hidden Step 2: Admin Key Generator Modal */}
      {generatorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 dark:bg-slate-950/80 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-keygen-title"
          onClick={() => setGeneratorOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-5 sm:p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h2
                    id="admin-keygen-title"
                    className="text-base font-bold text-slate-900 dark:text-slate-100 font-display"
                  >
                    {t.adminKeyGenTitle}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {t.adminKeyGenDesc}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGeneratorOpen(false)}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label={t.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleGenerateKey(e)} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-keygen-device"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-200"
                >
                  {t.adminKeyGenDeviceLabel}
                </label>
                <input
                  id="admin-keygen-device"
                  type="text"
                  autoFocus
                  value={targetDeviceId}
                  onChange={(e) => {
                    setTargetDeviceId(formatDeviceIdInput(e.target.value));
                    setGeneratorError(null);
                    setGeneratedKey('');
                    setCopiedGeneratedKey(false);
                  }}
                  placeholder="STM-XXXX-XXXX"
                  autoCapitalize="characters"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={13}
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-base font-mono tabular-nums font-semibold tracking-wider text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
                />
              </div>

              {generatorError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-xs text-rose-700 dark:text-rose-300"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{generatorError}</span>
                </div>
              )}

              <div className="flex items-center gap-2.5">
                <button
                  type="submit"
                  disabled={generatingKey}
                  className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <KeyRound className="w-4 h-4 shrink-0" />
                  <span>{t.adminKeyGenBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearGenerator}
                  className="min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t.adminKeyGenClearBtn}</span>
                </button>
              </div>
            </form>

            {generatedKey && (
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t.adminKeyGenResultLabel}
                </p>
                <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70">
                  <span className="text-base sm:text-lg font-bold font-mono tabular-nums tracking-widest text-emerald-900 dark:text-emerald-200 select-all">
                    {generatedKey}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyGeneratedKey()}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedGeneratedKey ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>{t.aboutCopied}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>{t.adminKeyGenCopyBtn}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
