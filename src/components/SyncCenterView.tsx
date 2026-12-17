import React, { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudOff,
  CloudUpload,
  Database,
  Download,
  Eye,
  EyeOff,
  FileJson,
  FolderKey,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Upload,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  exportCustomersCsv,
  exportFullBackupJson,
  exportPropertiesCsv,
} from '../lib/exportData';
import {
  EMPTY_CUSTOM_FIREBASE_CONFIG,
  isCustomFirebaseConfigComplete,
  parseFirebaseConfigSnippet,
  TeamSyncError,
} from '../lib/firebaseSync';
import { COPY } from '../lib/i18n';
import { isValidTeamCode, normalizeTeamCode } from '../lib/validation';
import type {
  Customer,
  EncryptedBackupImportStats,
  FirebaseCustomConfig,
  Followup,
  Language,
  Property,
  TeamSyncSettings,
  TeamSyncStatus,
  TeamSyncSummary,
} from '../types/crm';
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
  // Team Sync & Encrypted Backup props
  teamSettings: TeamSyncSettings;
  activeTeamCode: string;
  hasActiveTeam: boolean;
  teamSyncStatus: TeamSyncStatus;
  teamSyncError: string | null;
  teamSyncErrorCode: TeamSyncError['code'] | null;
  lastTeamSyncAt: string | null;
  lastTeamSyncSummary: TeamSyncSummary | null;
  customFirebaseUser: User | null;
  onUpdateTeamSettings: (next: TeamSyncSettings) => TeamSyncSettings;
  onSyncTeamNow: (override?: TeamSyncSettings) => Promise<TeamSyncSummary | null>;
  onExportEncryptedBackup: (teamCode?: string, teamPin?: string) => Promise<string>;
  onImportEncryptedBackup: (
    fileText: string,
    teamCode: string,
    teamPin: string
  ) => Promise<EncryptedBackupImportStats>;
  onSignInCustomFirebase: () => Promise<void>;
  onSignOutCustomFirebase: () => Promise<void>;
  // Existing handlers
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
  teamSettings,
  activeTeamCode,
  hasActiveTeam,
  teamSyncStatus,
  teamSyncError,
  teamSyncErrorCode,
  lastTeamSyncAt,
  lastTeamSyncSummary,
  customFirebaseUser,
  onUpdateTeamSettings,
  onSyncTeamNow,
  onExportEncryptedBackup,
  onImportEncryptedBackup,
  onSignInCustomFirebase,
  onSignOutCustomFirebase,
  onSignIn,
  onSignOut,
  onSyncLocalToCloud,
  onToggleOfflineSimulation,
  onLoadSampleData,
}) => {
  const t = COPY[lang];
  const isMy = lang === 'my';
  const [seeding, setSeeding] = useState(false);

  // Team settings draft inputs
  const [teamCodeInput, setTeamCodeInput] = useState(teamSettings.teamCode);
  const [teamPinInput, setTeamPinInput] = useState(teamSettings.teamPin);
  const [agentNameInput, setAgentNameInput] = useState(teamSettings.agentName);
  const [showTeamPin, setShowTeamPin] = useState(false);
  const [teamSavedToast, setTeamSavedToast] = useState<string | null>(null);
  const [teamFormError, setTeamFormError] = useState<string | null>(null);

  // Collapsible BYO Firebase Config state
  const [firebaseConfigOpen, setFirebaseConfigOpen] = useState(false);
  const [customEnabled, setCustomEnabled] = useState(teamSettings.customFirebaseEnabled);
  const [customCfg, setCustomCfg] = useState<FirebaseCustomConfig>(
    teamSettings.customFirebaseConfig
  );
  const [snippetText, setSnippetText] = useState('');
  const [firebaseConfigNotice, setFirebaseConfigNotice] = useState<string | null>(null);

  // Encrypted Backup Export/Import state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupNotice, setBackupNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [exportPromptOpen, setExportPromptOpen] = useState(false);
  const [exportPromptCode, setExportPromptCode] = useState(teamSettings.teamCode);
  const [exportPromptPin, setExportPromptPin] = useState(teamSettings.teamPin);

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [pendingImportText, setPendingImportText] = useState('');
  const [pendingImportFileName, setPendingImportFileName] = useState('');
  const [importCode, setImportCode] = useState(teamSettings.teamCode);
  const [importPin, setImportPin] = useState(teamSettings.teamPin);
  const [importBusy, setImportBusy] = useState(false);
  const [importModalError, setImportModalError] = useState<string | null>(null);

  useEffect(() => {
    setTeamCodeInput(teamSettings.teamCode);
    setTeamPinInput(teamSettings.teamPin);
    setAgentNameInput(teamSettings.agentName);
    setCustomEnabled(teamSettings.customFirebaseEnabled);
    setCustomCfg(teamSettings.customFirebaseConfig);
  }, [teamSettings]);

  const handleLoadSample = async () => {
    setSeeding(true);
    try {
      await onLoadSampleData();
    } finally {
      setSeeding(false);
    }
  };

  const buildDraftSettings = (): TeamSyncSettings => ({
    teamCode: normalizeTeamCode(teamCodeInput),
    teamPin: teamPinInput.trim(),
    agentName: agentNameInput.trim(),
    customFirebaseEnabled: customEnabled,
    customFirebaseConfig: customCfg,
  });

  const handleSaveTeamSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setTeamFormError(null);
    const normalized = normalizeTeamCode(teamCodeInput);
    if (!isValidTeamCode(normalized)) {
      setTeamFormError(
        isMy
          ? 'Team Code သည် အနည်းဆုံး ၃ လုံး (A-Z, 0-9, -) ဖြစ်ရပါမည်။ ဥပမာ STM-MGK-2026'
          : 'Team Code must be 3–64 characters using A-Z, 0-9, hyphens, or underscores (e.g., STM-MGK-2026).'
      );
      return;
    }
    const saved = onUpdateTeamSettings({
      ...teamSettings,
      teamCode: normalized,
      teamPin: teamPinInput.trim(),
      agentName: agentNameInput.trim(),
    });
    setTeamCodeInput(saved.teamCode);
    setTeamSavedToast(
      isMy
        ? `Team Workspace "${saved.teamCode}" ကို သိမ်းဆည်းပြီးပါပြီ။`
        : `Saved Team Workspace "${saved.teamCode}".`
    );
    window.setTimeout(() => setTeamSavedToast(null), 4000);
  };

  const handleClearTeamWorkspace = () => {
    setTeamFormError(null);
    onUpdateTeamSettings({
      ...teamSettings,
      teamCode: '',
      teamPin: '',
    });
    setTeamCodeInput('');
    setTeamPinInput('');
    setTeamSavedToast(
      isMy
        ? 'Team Workspace ချိတ်ဆက်မှု ဖြုတ်ပြီးပါပြီ (Local-only).'
        : 'Disconnected from Team Workspace (Local-only mode).'
    );
    window.setTimeout(() => setTeamSavedToast(null), 4000);
  };

  const handleSyncNowClick = async () => {
    setTeamFormError(null);
    const draft = buildDraftSettings();
    if (!isValidTeamCode(draft.teamCode)) {
      setTeamFormError(
        isMy
          ? 'Sync မလုပ်မီ Team Code (ဥပမာ STM-MGK-2026) ထည့်သွင်းပါ။'
          : 'Please enter a valid Team Code (e.g., STM-MGK-2026) before syncing.'
      );
      return;
    }
    onUpdateTeamSettings(draft);
    await onSyncTeamNow(draft);
  };

  const handleParseSnippet = () => {
    const parsed = parseFirebaseConfigSnippet(snippetText);
    if (!parsed) {
      setFirebaseConfigNotice(
        isMy
          ? 'Firebase Config စာသားပုံစံ မမှန်ကန်ပါ။ JSON သို့မဟုတ် firebaseConfig object ကို ထည့်ပါ။'
          : 'Could not parse Firebase config snippet. Paste JSON or your firebaseConfig object.'
      );
      return;
    }
    setCustomCfg(parsed);
    setCustomEnabled(true);
    setSnippetText('');
    setFirebaseConfigNotice(
      isMy
        ? 'Firebase credentials များကို ဖြည့်သွင်းပြီးပါပြီ — Save Config ကို နှိပ်ပါ။'
        : 'Parsed Firebase credentials into fields below — click Save Firebase Config.'
    );
  };

  const handleSaveCustomFirebase = () => {
    if (customEnabled && !isCustomFirebaseConfigComplete(customCfg)) {
      setFirebaseConfigNotice(
        isMy
          ? 'apiKey, authDomain, projectId နှင့် appId တို့ကို ပြည့်စုံစွာ ထည့်သွင်းပါ။'
          : 'Please fill in apiKey, authDomain, projectId, and appId.'
      );
      return;
    }
    onUpdateTeamSettings({
      ...teamSettings,
      teamCode: normalizeTeamCode(teamCodeInput),
      teamPin: teamPinInput.trim(),
      agentName: agentNameInput.trim(),
      customFirebaseEnabled: customEnabled,
      customFirebaseConfig: customCfg,
    });
    setFirebaseConfigNotice(
      customEnabled
        ? isMy
          ? `ကိုယ်ပိုင် Firebase (${customCfg.projectId}) ကို localStorage တွင် သိမ်းဆည်းပြီးပါပြီ။`
          : `Saved custom Firebase project (${customCfg.projectId}) to localStorage.`
        : isMy
        ? 'မူလ San Thit Myay Cloud စနစ်သို့ ပြန်ပြောင်းထားပါသည်။'
        : 'Switched back to built-in Cloud / Offline mode.'
    );
    window.setTimeout(() => setFirebaseConfigNotice(null), 5000);
  };

  const handleResetCustomFirebase = () => {
    setCustomEnabled(false);
    setCustomCfg({ ...EMPTY_CUSTOM_FIREBASE_CONFIG });
    onUpdateTeamSettings({
      ...teamSettings,
      customFirebaseEnabled: false,
      customFirebaseConfig: { ...EMPTY_CUSTOM_FIREBASE_CONFIG },
    });
    setFirebaseConfigNotice(
      isMy ? 'Custom Firebase Config ကို ရှင်းလင်းပြီးပါပြီ။' : 'Custom Firebase Config cleared.'
    );
    window.setTimeout(() => setFirebaseConfigNotice(null), 4000);
  };

  const handleStartExportBackup = async () => {
    setBackupNotice(null);
    const code = normalizeTeamCode(teamCodeInput || teamSettings.teamCode);
    const pin = teamPinInput.trim() || teamSettings.teamPin;
    if (!isValidTeamCode(code)) {
      setExportPromptCode(code);
      setExportPromptPin(pin);
      setExportPromptOpen(true);
      return;
    }
    try {
      const filename = await onExportEncryptedBackup(code, pin);
      setBackupNotice({
        type: 'success',
        text: isMy
          ? `Encrypted Team Backup (${filename}) ကို ဒေါင်းလုဒ်လုပ်ပြီးပါပြီ။`
          : `Exported encrypted backup: ${filename}`,
      });
    } catch (err) {
      setBackupNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Export failed.',
      });
    }
  };

  const handleConfirmExportPrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = normalizeTeamCode(exportPromptCode);
    if (!isValidTeamCode(code)) {
      setBackupNotice({
        type: 'error',
        text: isMy
          ? 'Backup သော့ခတ်ရန် Team Code (အနည်းဆုံး ၃ လုံး) ထည့်ပါ။'
          : 'Enter a valid Team Code (3+ chars) to lock the backup file.',
      });
      return;
    }
    try {
      const filename = await onExportEncryptedBackup(code, exportPromptPin.trim());
      setExportPromptOpen(false);
      setBackupNotice({
        type: 'success',
        text: isMy
          ? `Encrypted Team Backup (${filename}) ကို ဒေါင်းလုဒ်လုပ်ပြီးပါပြီ။`
          : `Exported encrypted backup: ${filename}`,
      });
    } catch (err) {
      setBackupNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Export failed.',
      });
    }
  };

  const handleSelectBackupFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setPendingImportText(content);
      setPendingImportFileName(file.name);
      setImportCode(normalizeTeamCode(teamCodeInput || teamSettings.teamCode));
      setImportPin(teamPinInput.trim() || teamSettings.teamPin);
      setImportModalError(null);
      setImportModalOpen(true);
    };
    reader.readAsText(file);
  };

  const handleConfirmImportBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    setImportModalError(null);
    const code = normalizeTeamCode(importCode);
    if (!isValidTeamCode(code)) {
      setImportModalError(
        isMy
          ? 'Team Code မှန်ကန်စွာ ထည့်သွင်းပါ (ဥပမာ STM-MGK-2026)။'
          : 'Please enter a valid Team Code.'
      );
      return;
    }
    setImportBusy(true);
    try {
      const stats = await onImportEncryptedBackup(pendingImportText, code, importPin.trim());
      setImportModalOpen(false);
      setPendingImportText('');
      const addedTotal = stats.addedClients + stats.addedListings + stats.addedFollowups;
      const updatedTotal =
        stats.updatedClients + stats.updatedListings + stats.updatedFollowups;
      const keptLocalTotal =
        stats.skippedNewerClients + stats.skippedNewerListings + stats.skippedNewerFollowups;
      setBackupNotice({
        type: 'success',
        text: isMy
          ? `Team "${stats.teamCode}" Backup ကို ပေါင်းစည်းပြီးပါပြီ — အသစ် ${addedTotal} ခု၊ အပ်ဒိတ် ${updatedTotal} ခု ထည့်သွင်းပြီး ပိုသစ်သောစက်တွင်းဒေတာ ${keptLocalTotal} ခုကို ထိန်းသိမ်းထားပါသည်။`
          : `Merged Team "${stats.teamCode}" backup — Added ${addedTotal}, Updated ${updatedTotal}, Preserved ${keptLocalTotal} newer local record(s).`,
      });
    } catch (err) {
      if (err instanceof TeamSyncError && err.code === 'WRONG_TEAM_KEY') {
        setImportModalError(
          isMy
            ? 'Team Code သို့မဟုတ် Team PIN မှားယွင်းနေပါသည်။ ဖိုင်ဖွင့်၍ မရပါ။'
            : 'Wrong Team Code or Team PIN — decryption failed.'
        );
      } else {
        setImportModalError(
          err instanceof Error ? err.message : isMy ? 'Backup ဖတ်မရပါ။' : 'Import failed.'
        );
      }
    } finally {
      setImportBusy(false);
    }
  };

  const formattedLastTeamSync = lastTeamSyncAt
    ? new Date(lastTeamSyncAt).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  const statusBadge = (() => {
    if (teamSyncStatus === 'offline') {
      return {
        cls: 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
        icon: <WifiOff className="w-3.5 h-3.5" />,
        label: isMy ? 'Offline (အော့ဖ်လိုင်း)' : 'Offline',
      };
    }
    if (teamSyncStatus === 'syncing') {
      return {
        cls: 'bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-800',
        icon: <RefreshCw className="w-3.5 h-3.5 animate-spin" />,
        label: isMy ? 'Syncing... (ချိတ်ဆက်နေသည်)' : 'Syncing...',
      };
    }
    if (teamSyncStatus === 'error') {
      return {
        cls: 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800',
        icon: <AlertCircle className="w-3.5 h-3.5" />,
        label: isMy ? 'Sync Error' : 'Sync Error',
      };
    }
    if (teamSyncStatus === 'synced' && hasActiveTeam) {
      return {
        cls: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
        icon: <CheckCircle2 className="w-3.5 h-3.5" />,
        label: isMy ? 'Synced (ချိတ်ဆက်ပြီး)' : 'Synced',
      };
    }
    return {
      cls: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
      icon: <Cloud className="w-3.5 h-3.5" />,
      label: hasActiveTeam
        ? isMy
          ? 'အသင့်ဖြစ်နေသည်'
          : 'Ready to Sync'
        : isMy
        ? 'Team Code မသတ်မှတ်ရသေးပါ'
        : 'Not Configured',
    };
  })();

  const syncErrorMessage = (() => {
    if (!teamSyncErrorCode && !teamSyncError) return null;
    if (teamSyncErrorCode === 'AUTH_REQUIRED') {
      return isMy
        ? 'Built-in Cloud Team Sync အသုံးပြုရန် Google အကောင့်ဖြင့် ၁ ကြိမ် ဝင်ရောက်ပေးပါ (သို့မဟုတ် ကိုယ်ပိုင် Firebase Config ထည့်ပါ)။'
        : 'Sign in with Google once to use built-in Cloud Team Sync (or configure your own Firebase project below).';
    }
    if (teamSyncErrorCode === 'INVALID_TEAM_PIN') {
      return isMy
        ? 'Team PIN မမှန်ကန်ပါ (သို့မဟုတ် ဤ Team Code အတွက် PIN ထည့်ရန် လိုအပ်ပါသည်)။'
        : 'Incorrect or missing Team PIN for this Team Code.';
    }
    return teamSyncError;
  })();

  return (
    <div className="space-y-6 max-w-4xl">
      {/* 1. Team Sync & Settings (Privacy-Scoped Workspace + BYO Firebase) */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/70 flex items-center justify-center shrink-0">
                <Users className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {isMy ? 'Team Sync & Settings (အဖွဲ့လိုက် Cloud Sync)' : 'Team Sync & Settings'}
                </h2>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border text-xs font-semibold ${statusBadge.cls}`}
                  >
                    {statusBadge.icon}
                    <span>{statusBadge.label}</span>
                  </span>
                  {formattedLastTeamSync && (
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {isMy ? `နောက်ဆုံး Sync: ${formattedLastTeamSync}` : `Last synced: ${formattedLastTeamSync}`}
                    </span>
                  )}
                  {hasActiveTeam && (
                    <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {activeTeamCode}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl pt-1">
              {isMy
                ? 'အင်တာနက်မရှိချိန်တွင် စက်ထဲ၌ Offline-First အပြည့်အဝ အလုပ်လုပ်ပြီး Team Code တူညီသော အဖွဲ့သားစက်များအကြား Firebase Cloud Sync ဖြင့် သီးသန့်ဖလှယ်နိုင်ပါသည်။'
                : 'Works 100% offline locally and syncs listings, clients, and follow-ups privately across devices sharing the exact same Team Code.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void handleSyncNowClick()}
            disabled={teamSyncStatus === 'syncing' || !isEffectivelyOnline}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 transition-colors shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw
              className={`w-4 h-4 ${teamSyncStatus === 'syncing' ? 'animate-spin' : ''}`}
            />
            <span>
              {teamSyncStatus === 'syncing'
                ? isMy
                  ? 'Syncing...'
                  : 'Syncing...'
                : isMy
                ? 'ယခု Sync လုပ်မည် (Sync Now)'
                : 'Sync Now'}
            </span>
          </button>
        </div>

        {/* Sync Feedback / Auth Helper / Summary */}
        {syncErrorMessage && (
          <div className="px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-rose-700 dark:text-rose-300 leading-relaxed">
              {syncErrorMessage}
            </p>
            {teamSyncErrorCode === 'AUTH_REQUIRED' && (
              <button
                type="button"
                onClick={() => void onSignIn()}
                disabled={!browserOnline}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-emerald-700 text-white text-xs font-medium hover:bg-slate-800 shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{isMy ? 'Google ဖြင့်ဝင်ရန်' : 'Sign in with Google'}</span>
              </button>
            )}
          </div>
        )}

        {lastTeamSyncSummary && teamSyncStatus === 'synced' && !syncErrorMessage && (
          <div className="px-4 py-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/70 text-xs text-emerald-900 dark:text-emerald-200 flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-semibold">
              {isMy ? `Team ${lastTeamSyncSummary.teamCode} Sync ပြီးစီး:` : `Team ${lastTeamSyncSummary.teamCode} Synced:`}
            </span>
            <span className="tabular-nums">
              {isMy ? 'အိမ်ခြံမြေ' : 'Listings'}: ↑{lastTeamSyncSummary.pushedListings} ↓
              {lastTeamSyncSummary.pulledListings}
            </span>
            <span className="tabular-nums">
              {isMy ? 'ဖောက်သည်' : 'Clients'}: ↑{lastTeamSyncSummary.pushedClients} ↓
              {lastTeamSyncSummary.pulledClients}
            </span>
            <span className="tabular-nums">
              Follow-up: ↑{lastTeamSyncSummary.pushedFollowups} ↓
              {lastTeamSyncSummary.pulledFollowups}
            </span>
          </div>
        )}

        {teamSavedToast && (
          <div className="px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-300">
            {teamSavedToast}
          </div>
        )}

        {teamFormError && (
          <div className="px-4 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-300">
            {teamFormError}
          </div>
        )}

        {/* Team Code + PIN + Agent Form */}
        <form onSubmit={handleSaveTeamSettings} className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="team-code-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {isMy ? 'Team Code / Workspace ID *' : 'Team Code / Workspace ID *'}
              </label>
              <input
                id="team-code-input"
                type="text"
                value={teamCodeInput}
                onChange={(e) => setTeamCodeInput(e.target.value.toUpperCase())}
                placeholder="STM-MGK-2026"
                maxLength={64}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="team-pin-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {isMy ? 'Team PIN / Passcode (Optional)' : 'Team PIN / Passcode (Optional)'}
              </label>
              <div className="relative">
                <input
                  id="team-pin-input"
                  type={showTeamPin ? 'text' : 'password'}
                  value={teamPinInput}
                  onChange={(e) => setTeamPinInput(e.target.value)}
                  placeholder={isMy ? 'ဥပမာ 202688' : 'e.g. 202688'}
                  maxLength={32}
                  className="w-full h-11 pl-3.5 pr-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-600"
                />
                <button
                  type="button"
                  onClick={() => setShowTeamPin((prev) => !prev)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  aria-label={showTeamPin ? 'Hide PIN' : 'Show PIN'}
                >
                  {showTeamPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="team-agent-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {isMy ? 'အကျိုးဆောင်အမည် (Created By)' : 'Agent Name (Created By)'}
              </label>
              <input
                id="team-agent-input"
                type="text"
                value={agentNameInput}
                onChange={(e) => setAgentNameInput(e.target.value)}
                placeholder={isMy ? 'ဥပမာ - ကိုသူရ' : 'e.g., Ko Thura'}
                maxLength={120}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <span>
                {isMy
                  ? 'ဒေတာများကို teams/{TeamCode} အောက်တွင် သီးသန့်သိမ်းဆည်းသဖြင့် အခြား Team များ မမြင်နိုင်ပါ။'
                  : 'All synced data is strictly scoped inside teams/{TeamCode} — hidden from other teams.'}
              </span>
            </p>

            <div className="flex flex-wrap items-center gap-2">
              {hasActiveTeam && (
                <button
                  type="button"
                  onClick={handleClearTeamWorkspace}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {isMy ? 'Team ဖြုတ်ရန်' : 'Clear Team'}
                </button>
              )}
              <button
                type="submit"
                className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-semibold hover:bg-slate-800 dark:hover:bg-slate-600 transition-colors cursor-pointer"
              >
                {isMy ? 'Team Settings သိမ်းရန်' : 'Save Team Settings'}
              </button>
            </div>
          </div>
        </form>

        {/* Collapsible Bring Your Own Firebase Config Form */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setFirebaseConfigOpen((prev) => !prev)}
            className="w-full flex items-center justify-between gap-3 py-2 text-left cursor-pointer group"
          >
            <div className="flex items-center gap-2.5">
              <Settings2 className="w-4 h-4 text-slate-600 dark:text-slate-400" />
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-200 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">
                {isMy
                  ? 'Firebase Config (ကိုယ်ပိုင် Firebase Project ထည့်သွင်းရန် - Optional)'
                  : 'Firebase Config (Bring Your Own Firebase — Optional)'}
              </span>
              {teamSettings.customFirebaseEnabled && (
                <span className="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 text-[11px] font-semibold">
                  {teamSettings.customFirebaseConfig.projectId || 'Custom'}
                </span>
              )}
            </div>
            {firebaseConfigOpen ? (
              <ChevronUp className="w-4 h-4 text-slate-500" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-500" />
            )}
          </button>

          {firebaseConfigOpen && (
            <div className="mt-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={customEnabled}
                    onChange={(e) => setCustomEnabled(e.target.checked)}
                    className="w-4 h-4 accent-emerald-700 rounded"
                  />
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {isMy
                      ? 'ကိုယ်ပိုင် Firebase Credentials (localStorage) ကို အသုံးပြုမည်'
                      : 'Use Custom Firebase Credentials (saved in localStorage)'}
                  </span>
                </label>

                {customEnabled && isCustomFirebaseConfigComplete(customCfg) && (
                  <div>
                    {customFirebaseUser ? (
                      <button
                        type="button"
                        onClick={() => void onSignOutCustomFirebase()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>
                          {customFirebaseUser.email || 'Signed in'} · {t.signOut}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void onSignInCustomFirebase()}
                        disabled={!browserOnline}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-emerald-700 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        <span>
                          {isMy ? 'Custom Project တွင် Google ဖြင့်ဝင်ရန်' : 'Sign in to Custom Project'}
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Quick Paste Box */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {isMy
                    ? 'Firebase Console မှ Config Snippet / JSON ကို တိုက်ရိုက် Paste လုပ်ပြီး ဖြည့်နိုင်သည်'
                    : 'Quick Paste firebaseConfig JSON or JS snippet (optional)'}
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <textarea
                    rows={2}
                    value={snippetText}
                    onChange={(e) => setSnippetText(e.target.value)}
                    placeholder='{ "apiKey": "...", "authDomain": "...", "projectId": "...", "storageBucket": "...", "messagingSenderId": "...", "appId": "..." }'
                    className="flex-1 p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-600"
                  />
                  <button
                    type="button"
                    onClick={handleParseSnippet}
                    className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 shrink-0 cursor-pointer"
                  >
                    {isMy ? 'အလိုအလျောက်ဖြည့်ရန်' : 'Auto-Fill Fields'}
                  </button>
                </div>
              </div>

              {/* 6 Standard Firebase Web Config Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(
                  [
                    ['apiKey', 'apiKey'],
                    ['authDomain', 'authDomain'],
                    ['projectId', 'projectId'],
                    ['storageBucket', 'storageBucket'],
                    ['messagingSenderId', 'messagingSenderId'],
                    ['appId', 'appId'],
                  ] as const
                ).map(([field, label]) => (
                  <div key={field} className="space-y-1">
                    <label className="block text-[11px] font-semibold font-mono text-slate-600 dark:text-slate-400">
                      {label}
                    </label>
                    <input
                      type="text"
                      value={customCfg[field]}
                      onChange={(e) =>
                        setCustomCfg((prev) => ({ ...prev, [field]: e.target.value }))
                      }
                      placeholder={label}
                      className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                ))}
              </div>

              {firebaseConfigNotice && (
                <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  {firebaseConfigNotice}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={handleResetCustomFirebase}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {isMy ? 'မူလအတိုင်းပြန်ထားရန်' : 'Reset to Default'}
                </button>
                <button
                  type="button"
                  onClick={handleSaveCustomFirebase}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer"
                >
                  {isMy ? 'Firebase Config သိမ်းဆည်းရန်' : 'Save Firebase Config'}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 2. Encrypted Offline Team Backup / Restore */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {isMy
                  ? 'Encrypted Team Backup / Restore (စကားဝှက်ဖြင့် လုံခြုံသော Backup)'
                  : 'Encrypted Offline Team Backup / Restore'}
              </h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              {isMy
                ? 'Team Code + Team PIN ဖြင့် AES စနစ်ဖြင့် သော့ခတ်ထားသော Backup ဖိုင်ထုတ်ယူပြီး Viber/Telegram မှတစ်ဆင့် အဖွဲ့သားထံ ပေးပို့နိုင်သည်။ ပြန်သွင်းရာတွင် updatedAt အချိန်ကို နှိုင်းယှဉ်၍ ပိုသစ်သောဒေတာများကို မဖျက်ဘဲ ပေါင်းစည်းပေးပါသည်။'
                : 'Export a JSON backup encrypted with your Team Code & PIN so only matching teammates can unlock it. Importing merges records safely using updatedAt timestamps without overwriting newer local edits.'}
            </p>
          </div>
        </div>

        {backupNotice && (
          <div
            className={`px-4 py-3 rounded-xl border text-xs font-medium ${
              backupNotice.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
            }`}
          >
            {backupNotice.text}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void handleStartExportBackup()}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-emerald-700 text-white text-xs sm:text-sm font-semibold hover:bg-slate-800 dark:hover:bg-emerald-600 transition-colors cursor-pointer"
          >
            <FolderKey className="w-4 h-4" />
            <span>
              {isMy ? 'Export Team Backup (Encrypted)' : 'Export Team Backup'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setBackupNotice(null);
              fileInputRef.current?.click();
            }}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>
              {isMy ? 'Import Team Backup (Restore)' : 'Import Team Backup'}
            </span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.stmbackup.json,application/json"
            onChange={handleSelectBackupFile}
            className="hidden"
          />
        </div>

        {/* Inline prompt if exporting without saved Team Code */}
        {exportPromptOpen && (
          <form
            onSubmit={(e) => void handleConfirmExportPrompt(e)}
            className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3"
          >
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              {isMy
                ? 'Backup ဖိုင်ကို သော့ခတ်ရန် Team Code နှင့် PIN ထည့်ပါ-'
                : 'Enter Team Code and optional PIN to encrypt this backup:'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={exportPromptCode}
                onChange={(e) => setExportPromptCode(e.target.value.toUpperCase())}
                placeholder="STM-MGK-2026"
                className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-semibold text-slate-900 dark:text-slate-100"
              />
              <input
                type="password"
                value={exportPromptPin}
                onChange={(e) => setExportPromptPin(e.target.value)}
                placeholder={isMy ? 'Team PIN (Optional)' : 'Team PIN (Optional)'}
                className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setExportPromptOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
              >
                {isMy ? 'သော့ခတ်ပြီး Export လုပ်ရန်' : 'Encrypt & Export'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* 3. Personal Cloud Account & Sync Overview (Existing) */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {t.cloudSectionTitle}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              {t.cloudSectionDesc}
            </p>
          </div>
          <PWAInstallButton lang={lang} />
        </div>

        {/* Real Connectivity & Queue Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.networkLabel}</p>
            <div className="flex items-center gap-2 text-sm font-semibold">
              {isEffectivelyOnline ? (
                <>
                  <Wifi className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                  <span className="text-emerald-700 dark:text-emerald-400">{t.onlineStatus}</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                  <span className="text-amber-700 dark:text-amber-400">
                    {!browserOnline ? t.offlineStatus : t.simulatedOfflineStatus}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.pendingQueueLabel}</p>
            <p className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {pendingCloudWrites}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.localDraftsLabel}</p>
            <p className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {localDraftCount}
            </p>
          </div>
        </div>

        {authError && (
          <div className="px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-xs text-rose-700 dark:text-rose-300">
            {authError}
          </div>
        )}

        {/* Auth & Cloud Sync Actions */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {user ? (
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 font-semibold text-sm flex items-center justify-center shrink-0">
                {(user.displayName || user.email || 'A').slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {user.displayName || user.email}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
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
            <div className="flex items-center gap-2.5 text-sm text-slate-600 dark:text-slate-300">
              <CloudOff className="w-5 h-5 text-slate-400 dark:text-slate-500 shrink-0" />
              <span>
                {isMy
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
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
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
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-emerald-700 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-emerald-600 transition-colors cursor-pointer disabled:opacity-50"
              >
                <LogIn className="w-4 h-4" />
                <span>{t.signInGoogle}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 4. Offline Test Mode Control */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 max-w-xl">
          <div className="flex items-center gap-2">
            <Cloud className="w-4 h-4 text-slate-700 dark:text-slate-300" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t.testOfflineMode}
            </h3>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {t.testOfflineDesc}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void onToggleOfflineSimulation()}
          className={`min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            simulatedOffline
              ? 'bg-amber-600 text-white hover:bg-amber-700'
              : 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700'
          }`}
        >
          {simulatedOffline
            ? isMy
              ? 'အွန်လိုင်းပြန်ဖွင့်ပြီး Sync လုပ်ရန်'
              : 'Go Back Online & Sync'
            : isMy
            ? 'Offline မုဒ် စမ်းသပ်ရန်'
            : 'Simulate Offline Mode'}
        </button>
      </section>

      {/* 5. Data Export & Sample Data */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="space-y-1">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {t.dataBackupTitle}
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {t.dataBackupDesc}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => exportCustomersCsv(customers)}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>
              {t.navCustomers} ({customers.length}) · {t.exportCsv}
            </span>
          </button>

          <button
            type="button"
            onClick={() => exportPropertiesCsv(properties)}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>
              {t.navProperties} ({properties.length}) · {t.exportCsv}
            </span>
          </button>

          <button
            type="button"
            onClick={() => exportFullBackupJson(customers, properties, followups)}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
          >
            <FileJson className="w-4 h-4" />
            <span>{t.exportJson}</span>
          </button>

          <button
            type="button"
            onClick={handleLoadSample}
            disabled={seeding}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer disabled:opacity-50"
          >
            <Database className="w-4 h-4" />
            <span>{seeding ? '...' : t.loadSample}</span>
          </button>
        </div>
      </section>

      {/* Import Encrypted Backup Verification Modal */}
      {importModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-slate-950/75 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => !importBusy && setImportModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center shrink-0">
                  <KeyRound className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {isMy ? 'Team Backup ဖွင့်ရန် (Decrypt & Merge)' : 'Unlock Encrypted Team Backup'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[260px]">
                    {pendingImportFileName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !importBusy && setImportModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label={t.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {isMy
                ? 'ဤ Backup ဖိုင်နှင့် ကိုက်ညီသော Team Code နှင့် Team PIN ကို ထည့်သွင်းပါ။ စက်ထဲရှိ ပိုသစ်သောဒေတာများကို မဖျက်ဘဲ Merge လုပ်ပေးပါမည်။'
                : 'Enter the matching Team Code and Team PIN to unlock this backup. Newer local edits will be preserved automatically.'}
            </p>

            {importModalError && (
              <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-300">
                {importModalError}
              </div>
            )}

            <form onSubmit={(e) => void handleConfirmImportBackup(e)} className="space-y-3">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Team Code
                </label>
                <input
                  type="text"
                  autoFocus
                  value={importCode}
                  onChange={(e) => setImportCode(e.target.value.toUpperCase())}
                  placeholder="STM-MGK-2026"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono font-semibold text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Team PIN / Passcode
                </label>
                <input
                  type="password"
                  value={importPin}
                  onChange={(e) => setImportPin(e.target.value)}
                  placeholder={isMy ? 'PIN မရှိလျှင် ဗလာထားပါ' : 'Leave blank if no PIN was used'}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={importBusy}
                  onClick={() => setImportModalOpen(false)}
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={importBusy}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer disabled:opacity-50"
                >
                  {importBusy
                    ? isMy
                      ? 'စစ်ဆေးနေသည်...'
                      : 'Decrypting...'
                    : isMy
                    ? 'ဖွင့်ပြီး Merge လုပ်ရန်'
                    : 'Decrypt & Merge'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
