import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Cloud,
  CloudOff,
  CloudUpload,
  Database,
  Download,
  FileJson,
  LogIn,
  LogOut,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  exportCustomersCsv,
  exportFullBackupJson,
  exportPropertiesCsv,
} from '../lib/exportData';
import { COPY } from '../lib/i18n';
import type { Customer, Followup, Language, Property } from '../types/crm';
import { PWAInstallButton } from './PWAInstallButton';

interface SyncCenterViewProps {
  lang: Language;
  user: User | null;
  authError: string | null;
  browserOnline: boolean;
  simulatedOffline: boolean;
  isEffectivelyOnline: boolean;
  pendingCloudWrites: number;
  localDraftCount: number;
  isSyncingLocal: boolean;
  lastSyncedAt: number | null;
  customers: Customer[];
  properties: Property[];
  followups: Followup[];
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSyncLocalToCloud: () => Promise<void>;
  onToggleOfflineSimulation: () => Promise<void>;
  onLoadSampleData: () => Promise<void>;
}

export const SyncCenterView: React.FC<SyncCenterViewProps> = ({
  lang,
  user,
  authError,
  browserOnline,
  simulatedOffline,
  isEffectivelyOnline,
  pendingCloudWrites,
  localDraftCount,
  isSyncingLocal,
  lastSyncedAt,
  customers,
  properties,
  followups,
  onSignIn,
  onSignOut,
  onSyncLocalToCloud,
  onToggleOfflineSimulation,
  onLoadSampleData,
}) => {
  const t = COPY[lang];
  const [seeding, setSeeding] = useState(false);

  const handleLoadSample = async () => {
    setSeeding(true);
    try {
      await onLoadSampleData();
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Cloud Account & Sync Overview */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-slate-900">{t.cloudSectionTitle}</h2>
            <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
              {t.cloudSectionDesc}
            </p>
          </div>
          <PWAInstallButton lang={lang} />
        </div>

        {/* Real Connectivity & Queue Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
          <div className="space-y-1">
            <p className="text-xs text-slate-500">{t.networkLabel}</p>
            <div className="flex items-center gap-2 text-sm font-semibold">
              {isEffectivelyOnline ? (
                <>
                  <Wifi className="w-4 h-4 text-emerald-700" />
                  <span className="text-emerald-700">{t.onlineStatus}</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-4 h-4 text-amber-700" />
                  <span className="text-amber-700">
                    {!browserOnline ? t.offlineStatus : t.simulatedOfflineStatus}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-xs text-slate-500">{t.pendingQueueLabel}</p>
            <p className="text-sm font-bold font-mono tabular-nums text-slate-900">
              {pendingCloudWrites}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-xs text-slate-500">{t.localDraftsLabel}</p>
            <p className="text-sm font-bold font-mono tabular-nums text-slate-900">
              {localDraftCount}
            </p>
          </div>
        </div>

        {authError && (
          <div className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {authError}
          </div>
        )}

        {/* Auth & Cloud Sync Actions */}
        <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {user ? (
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-sm flex items-center justify-center shrink-0">
                {(user.displayName || user.email || 'A').slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">
                  {user.displayName || user.email}
                </p>
                <p className="text-xs text-slate-500 truncate">
                  {user.email}
                  {lastSyncedAt
                    ? ` · ${new Date(lastSyncedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}`
                    : ''}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 text-sm text-slate-600">
              <CloudOff className="w-5 h-5 text-slate-400 shrink-0" />
              <span>
                {lang === 'my'
                  ? 'လက်ရှိတွင် စက်ထဲ၌ Offline သိမ်းဆည်းနေသည်။ Cloud Sync ဖွင့်ရန် Google ဖြင့်ဝင်ပါ။'
                  : 'Currently saving offline on this device. Sign in with Google to enable multi-device Cloud Sync.'}
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {user ? (
              <>
                {localDraftCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void onSyncLocalToCloud()}
                    disabled={isSyncingLocal || !isEffectivelyOnline}
                    className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <CloudUpload className="w-4 h-4" />
                    <span>
                      {isSyncingLocal ? '...' : `${t.syncNowLocal} (${localDraftCount})`}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t.signOut}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => void onSignIn()}
                disabled={!browserOnline}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
              >
                <LogIn className="w-4 h-4" />
                <span>{t.signInGoogle}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Offline Test Mode Control (Uses real Firestore disableNetwork / enableNetwork) */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 max-w-xl">
          <div className="flex items-center gap-2">
            <Cloud className="w-4 h-4 text-slate-700" />
            <h3 className="text-base font-semibold text-slate-900">{t.testOfflineMode}</h3>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">{t.testOfflineDesc}</p>
        </div>

        <button
          type="button"
          onClick={() => void onToggleOfflineSimulation()}
          className={`min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            simulatedOffline
              ? 'bg-amber-600 text-white hover:bg-amber-700'
              : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
          }`}
        >
          {simulatedOffline
            ? lang === 'my'
              ? 'အွန်လိုင်းပြန်ဖွင့်ပြီး Sync လုပ်ရန်'
              : 'Go Back Online & Sync'
            : lang === 'my'
            ? 'Offline မုဒ် စမ်းသပ်ရန်'
            : 'Simulate Offline Mode'}
        </button>
      </section>

      {/* Data Export & Sample Data */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="space-y-1">
          <h3 className="text-base font-semibold text-slate-900">{t.dataBackupTitle}</h3>
          <p className="text-sm text-slate-600 leading-relaxed">{t.dataBackupDesc}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => exportCustomersCsv(customers)}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-medium hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>
              {t.navCustomers} ({customers.length}) · {t.exportCsv}
            </span>
          </button>

          <button
            type="button"
            onClick={() => exportPropertiesCsv(properties)}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-medium hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>
              {t.navProperties} ({properties.length}) · {t.exportCsv}
            </span>
          </button>

          <button
            type="button"
            onClick={() => exportFullBackupJson(customers, properties, followups)}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-medium hover:bg-slate-50 cursor-pointer"
          >
            <FileJson className="w-4 h-4" />
            <span>{t.exportJson}</span>
          </button>

          <button
            type="button"
            onClick={handleLoadSample}
            disabled={seeding}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 text-xs font-medium hover:bg-slate-100 cursor-pointer disabled:opacity-50"
          >
            <Database className="w-4 h-4" />
            <span>{seeding ? '...' : t.loadSample}</span>
          </button>
        </div>
      </section>
    </div>
  );
};
