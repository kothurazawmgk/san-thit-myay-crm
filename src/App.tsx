import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  Cloud,
  CloudOff,
  HelpCircle,
  Info,
  KeyRound,
  Languages,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sun,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { AboutView } from './components/AboutView';
import { ActivationScreen } from './components/ActivationScreen';
import { AdCopyModal } from './components/AdCopyModal';
import { CustomerModal } from './components/CustomerModal';
import { CustomersView } from './components/CustomersView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FollowupModal } from './components/FollowupModal';
import { FollowupsView } from './components/FollowupsView';
import { OverviewView } from './components/OverviewView';
import { PropertiesView } from './components/PropertiesView';
import { PropertyModal } from './components/PropertyModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SyncCenterView } from './components/SyncCenterView';
import { TeamAdminView } from './components/TeamAdminView';
import { UserGuideModal } from './components/UserGuideModal';
import { useCrmStore } from './hooks/useCrmStore';
import { COPY } from './lib/i18n';
import {
  clearStoredLicenseKey,
  getOrCreateDeviceId,
  getOrInitTrialStartedAt,
  getStoredLicenseKey,
  getTrialDaysRemaining,
  isManualLockActive,
  saveStoredLicenseKey,
  setManualLockActive,
  verifyLicenseKey,
} from './lib/licensing';
import { getTodayISO } from './lib/validation';
import type { ActiveTab, Customer, Language, Property } from './types/crm';

function CrmWorkspace() {
  const store = useCrmStore();
  const [lang, setLang] = useState<Language>(() => {
    try {
      return localStorage.getItem('santhitmyay_lang') === 'en' ? 'en' : 'my';
    } catch {
      return 'my';
    }
  });
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('santhitmyay_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);

  // Modal states
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  const [propertyModalOpen, setPropertyModalOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);
  const [adCopyProperty, setAdCopyProperty] = useState<Property | null>(null);

  const [followupModalOpen, setFollowupModalOpen] = useState(false);
  const [followupDefaultCustomerId, setFollowupDefaultCustomerId] = useState<string | undefined>(
    undefined
  );

  // Inline brand rename state in header
  const [isEditingBrand, setIsEditingBrand] = useState(false);
  const [brandDraft, setBrandDraft] = useState('');

  // Mobile slide-over navigation drawer state
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // User Guide modal state
  const [guideOpen, setGuideOpen] = useState(false);

  // Exit confirmation and exited state
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [hasExited, setHasExited] = useState(false);

  // Google Maps Platform quota-exceeded banner state (Case A demo key Tier-2)
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  // Device License & Activation Gate state
  const deviceId = useMemo(() => getOrCreateDeviceId(), []);
  const trialStartedAt = useMemo(() => getOrInitTrialStartedAt(), []);
  const trialDaysRemaining = getTrialDaysRemaining(trialStartedAt);
  const [storedLicenseKey, setStoredLicenseKey] = useState<string>(() => getStoredLicenseKey());
  const [licenseVerified, setLicenseVerified] = useState<boolean>(false);
  const [licenseChecking, setLicenseChecking] = useState<boolean>(() =>
    Boolean(getStoredLicenseKey())
  );
  const [manualLocked, setManualLocked] = useState<boolean>(() => isManualLockActive());
  const [showActivationScreen, setShowActivationScreen] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    const saved = storedLicenseKey;
    if (!saved) {
      setLicenseVerified(false);
      setLicenseChecking(false);
      return;
    }
    setLicenseChecking(true);
    void verifyLicenseKey(deviceId, saved).then((valid) => {
      if (!active) return;
      if (!valid) {
        clearStoredLicenseKey();
        setStoredLicenseKey('');
      }
      setLicenseVerified(valid);
      setLicenseChecking(false);
    });
    return () => {
      active = false;
    };
  }, [deviceId, storedLicenseKey]);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('santhitmyay_theme', theme);
    } catch {
      // ignore
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#020617' : '#ffffff');
    }
  }, [theme]);

  const t = COPY[lang];
  const displayBrand = store.brandName || t.brand;
  const today = getTodayISO();

  const startEditingBrand = () => {
    setBrandDraft(displayBrand);
    setIsEditingBrand(true);
  };

  const commitBrandEdit = async () => {
    await store.saveBrandName(brandDraft, lang);
    setIsEditingBrand(false);
  };

  const dueFollowupCount = useMemo(
    () =>
      store.followups.filter((f) => f.status === 'pending' && f.dueDate <= today).length,
    [store.followups, today]
  );

  const toggleLanguage = () => {
    const next: Language = lang === 'my' ? 'en' : 'my';
    setLang(next);
    try {
      localStorage.setItem('santhitmyay_lang', next);
    } catch {
      // ignore
    }
  };

  const navItems: Array<{
    key: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeCount?: number;
  }> = [
    { key: 'overview', label: t.navOverview, icon: LayoutDashboard },
    { key: 'customers', label: t.navCustomers, icon: Users },
    {
      key: 'followups',
      label: t.navFollowups,
      icon: CalendarClock,
      badgeCount: dueFollowupCount > 0 ? dueFollowupCount : undefined,
    },
    { key: 'properties', label: t.navProperties, icon: Building2 },
    { key: 'team', label: t.navTeam, icon: ShieldCheck },
    {
      key: 'sync',
      label: t.navSync,
      icon: store.isEffectivelyOnline && store.isCloudMode ? Cloud : CloudOff,
      badgeCount:
        store.pendingCloudWrites > 0
          ? store.pendingCloudWrites
          : store.isCloudMode && store.localDraftCount > 0
          ? store.localDraftCount
          : undefined,
    },
    { key: 'about', label: t.navAbout, icon: Info },
  ];

  const mobileNavItems = navItems.filter((item) => item.key !== 'about' && item.key !== 'team');
  const activeTitle = navItems.find((n) => n.key === activeTab)?.label ?? t.navOverview;

  const openAddCustomer = () => {
    setEditingCustomer(null);
    setCustomerModalOpen(true);
  };

  const openEditCustomer = (c: Customer) => {
    setEditingCustomer(c);
    setCustomerModalOpen(true);
  };

  const openAddProperty = () => {
    setEditingProperty(null);
    setPropertyModalOpen(true);
  };

  const openEditProperty = (p: Property) => {
    setEditingProperty(p);
    setPropertyModalOpen(true);
  };

  const openAddFollowup = (customerId?: string) => {
    setFollowupDefaultCustomerId(customerId);
    setFollowupModalOpen(true);
  };

  const handlePrimaryAction = () => {
    if (activeTab === 'properties') {
      openAddProperty();
    } else if (activeTab === 'followups' && store.customers.length > 0) {
      openAddFollowup();
    } else if (activeTab === 'customers') {
      openAddCustomer();
    }
  };

  const primaryActionLabel =
    activeTab === 'properties'
      ? t.addProperty
      : activeTab === 'followups' && store.customers.length > 0
      ? t.addFollowup
      : activeTab === 'customers'
      ? t.addCustomer
      : null;

  const mobileCompactActionLabel = lang === 'my' ? 'အသစ်' : 'New';

  const navigateFromMobileMenu = (tab: ActiveTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const openExitConfirm = () => {
    setMobileMenuOpen(false);
    setExitConfirmOpen(true);
  };

  const handleConfirmExit = () => {
    setExitConfirmOpen(false);
    setHasExited(true);
    try {
      window.close();
    } catch {
      // Browsers may block window.close() for non-script-opened tabs; exited screen remains visible
    }
  };

  if (hasExited) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex items-center justify-center p-6 pt-safe-mobile pb-safe">
        <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-6 text-center space-y-5">
          <img
            src="/icon-192.png"
            alt={displayBrand}
            className="w-16 h-16 mx-auto rounded-2xl border border-slate-100 dark:border-slate-800 shadow-xs object-cover"
          />
          <div className="space-y-2">
            <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100 font-display">
              {t.exitedTitle}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              {t.exitedDesc}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setHasExited(false)}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 transition-colors cursor-pointer"
          >
            {t.reopenApp}
          </button>
        </div>
      </div>
    );
  }

  const isLockedOut = !licenseChecking && !licenseVerified && (trialDaysRemaining <= 0 || manualLocked);

  if (licenseChecking) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="w-8 h-8 rounded-full border-2 border-emerald-700 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (isLockedOut || showActivationScreen) {
    return (
      <ActivationScreen
        lang={lang}
        theme={theme}
        brandName={displayBrand}
        deviceId={deviceId}
        isActivated={licenseVerified}
        storedLicenseKey={storedLicenseKey}
        trialDaysRemaining={trialDaysRemaining}
        canDismiss={!isLockedOut}
        onToggleLanguage={toggleLanguage}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onActivated={(key) => {
          saveStoredLicenseKey(key);
          setStoredLicenseKey(key);
          setLicenseVerified(true);
          setManualLockActive(false);
          setManualLocked(false);
          setShowActivationScreen(false);
        }}
        onDismiss={() => setShowActivationScreen(false)}
      />
    );
  }

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row">
      {/* Desktop Sidebar Navigation (248px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[248px] lg:shrink-0 lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30">
        <div className="px-5 h-16 flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800">
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 font-display truncate">
            {displayBrand}
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Main Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 dark:bg-emerald-700 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badgeCount !== undefined && (
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      active
                        ? 'text-emerald-300 dark:text-emerald-100'
                        : 'text-rose-700 dark:text-rose-400 font-semibold'
                    }`}
                  >
                    {item.badgeCount}
                  </span>
                )}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium flex items-center gap-3 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            <HelpCircle className="w-4 h-4 shrink-0" />
            <span className="truncate">{t.navGuide}</span>
          </button>
        </nav>

        {/* Sidebar Footer: Sync Summary + Theme + Language + PWA + Exit */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('sync')}
            className="w-full text-left px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200">
              {!store.isEffectivelyOnline ? (
                <WifiOff className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
              ) : store.teamSyncStatus === 'syncing' ? (
                <RefreshCw className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 animate-spin shrink-0" />
              ) : store.hasActiveTeam && store.teamSyncStatus === 'synced' ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
              ) : store.isCloudMode ? (
                <Cloud className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
              ) : (
                <CloudOff className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
              )}
              <span className="truncate">
                {!store.isEffectivelyOnline
                  ? t.offlineStatus
                  : store.hasActiveTeam
                  ? store.teamSyncStatus === 'syncing'
                    ? 'Syncing...'
                    : store.teamSyncStatus === 'synced'
                    ? `Synced (${store.activeTeamCode})`
                    : `Team: ${store.activeTeamCode}`
                  : store.isCloudMode
                  ? store.pendingCloudWrites > 0
                    ? `${t.syncPending} (${store.pendingCloudWrites})`
                    : t.syncSynced
                  : t.syncOfflineLocal}
              </span>
            </div>
            {(store.lastTeamSyncAt || store.user) && (
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {store.lastTeamSyncAt
                  ? `${lang === 'my' ? 'နောက်ဆုံး Sync' : 'Last synced'}: ${new Date(
                      store.lastTeamSyncAt
                    ).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                  : store.user?.email || store.user?.displayName}
              </p>
            )}
          </button>

          {/* Theme Mode Selector (Light / Dark) */}
          <div
            className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70"
            role="group"
            aria-label="Theme"
          >
            <button
              type="button"
              onClick={() => setTheme('light')}
              aria-pressed={theme === 'light'}
              className={`min-h-[34px] px-2 py-1 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                theme === 'light'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Sun className="w-3.5 h-3.5 shrink-0" />
              <span>{t.themeLight}</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              aria-pressed={theme === 'dark'}
              className={`min-h-[34px] px-2 py-1 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                theme === 'dark'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Moon className="w-3.5 h-3.5 shrink-0" />
              <span>{t.themeDark}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLanguage}
              className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Languages className="w-3.5 h-3.5" />
              <span>{lang === 'my' ? 'English' : 'မြန်မာ'}</span>
            </button>
          </div>

          <PWAInstallButton lang={lang} compact />

          <button
            type="button"
            onClick={openExitConfirm}
            className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50/70 dark:bg-rose-950/40 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100/80 dark:hover:bg-rose-900/50 hover:border-rose-300 dark:hover:border-rose-700 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>{t.exitApp}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Over Menu Drawer (< lg) */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/50 dark:bg-slate-950/75 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside
            className="relative w-[280px] max-w-[84vw] bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 h-full shadow-2xl flex flex-col pt-safe-mobile pb-safe z-10"
            aria-label="Mobile Menu"
          >
            <div className="px-4 h-14 flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <span className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 font-display truncate">
                {displayBrand}
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label={t.close}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Drawer Navigation">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => navigateFromMobileMenu(item.key)}
                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-900 dark:bg-emerald-700 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badgeCount !== undefined && (
                      <span
                        className={`text-xs font-mono tabular-nums ${
                          active
                            ? 'text-emerald-300 dark:text-emerald-100'
                            : 'text-rose-700 dark:text-rose-400 font-semibold'
                        }`}
                      >
                        {item.badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setGuideOpen(true);
                }}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium flex items-center gap-3 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                <HelpCircle className="w-4 h-4 shrink-0" />
                <span className="truncate">{t.navGuide}</span>
              </button>
            </nav>

            <div className="p-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5 shrink-0">
              <button
                type="button"
                onClick={() => navigateFromMobileMenu('sync')}
                className="w-full text-left px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200">
                  {!store.isEffectivelyOnline ? (
                    <WifiOff className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
                  ) : store.teamSyncStatus === 'syncing' ? (
                    <RefreshCw className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 animate-spin shrink-0" />
                  ) : store.hasActiveTeam && store.teamSyncStatus === 'synced' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  ) : store.isCloudMode ? (
                    <Cloud className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  ) : (
                    <CloudOff className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                  )}
                  <span className="truncate">
                    {!store.isEffectivelyOnline
                      ? t.offlineStatus
                      : store.hasActiveTeam
                      ? store.teamSyncStatus === 'syncing'
                        ? 'Syncing...'
                        : store.teamSyncStatus === 'synced'
                        ? `Synced (${store.activeTeamCode})`
                        : `Team: ${store.activeTeamCode}`
                      : store.isCloudMode
                      ? store.pendingCloudWrites > 0
                        ? `${t.syncPending} (${store.pendingCloudWrites})`
                        : t.syncSynced
                      : t.syncOfflineLocal}
                  </span>
                </div>
                {(store.lastTeamSyncAt || store.user) && (
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {store.lastTeamSyncAt
                      ? `${lang === 'my' ? 'နောက်ဆုံး Sync' : 'Last synced'}: ${new Date(
                          store.lastTeamSyncAt
                        ).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                      : store.user?.email || store.user?.displayName}
                  </p>
                )}
              </button>

              {/* Mobile Theme Mode Selector (Light / Dark) */}
              <div
                className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70"
                role="group"
                aria-label="Theme"
              >
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  aria-pressed={theme === 'light'}
                  className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    theme === 'light'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.themeLight}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  aria-pressed={theme === 'dark'}
                  className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    theme === 'dark'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.themeDark}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={toggleLanguage}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Languages className="w-4 h-4" />
                <span>{lang === 'my' ? 'Switch to English (EN)' : 'မြန်မာဘာသာသို့ ပြောင်းရန်'}</span>
              </button>

              <PWAInstallButton lang={lang} compact />

              <button
                type="button"
                onClick={openExitConfirm}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50/70 dark:bg-rose-950/40 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100/80 dark:hover:bg-rose-900/50 hover:border-rose-300 dark:hover:border-rose-700 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>{t.exitApp}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 w-full lg:pl-[248px] flex flex-col min-h-screen overflow-x-hidden">
        {/* Top Bar (Safe-area notch clearance + spacious 56px mobile / 64px desktop bar) */}
        <header className="sticky top-0 z-20 pt-safe-mobile bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-3.5 sm:px-6 lg:px-8">
          <div className="h-14 lg:h-16 flex items-center justify-between gap-2.5 sm:gap-4">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden min-h-[40px] min-w-[40px] -ml-1 inline-flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
                aria-label={lang === 'my' ? 'မီနူးဖွင့်ရန်' : 'Open menu'}
              >
                <Menu className="w-5 h-5" />
              </button>

              {isEditingBrand ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void commitBrandEdit();
                  }}
                  className="flex items-center gap-1.5 min-w-0 max-w-sm w-full"
                >
                  <input
                    type="text"
                    autoFocus
                    maxLength={120}
                    value={brandDraft}
                    onChange={(e) => setBrandDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') setIsEditingBrand(false);
                    }}
                    placeholder={lang === 'my' ? 'လုပ်ငန်းအမည် ထည့်ပါ...' : 'Enter workspace name...'}
                    className="min-w-0 flex-1 h-9 px-3 text-sm font-semibold text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-950 border border-emerald-600 dark:border-emerald-500 rounded-lg focus:outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                  <button
                    type="submit"
                    className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 transition-colors shrink-0 cursor-pointer"
                    aria-label={t.save}
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditingBrand(false)}
                    className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
                    aria-label={t.cancel}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </form>
              ) : (
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={startEditingBrand}
                    className="group inline-flex items-center gap-1.5 min-w-0 max-w-full rounded-lg py-1 px-1.5 -ml-1 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    title={lang === 'my' ? 'နာမည်ပြောင်းရန် နှိပ်ပါ' : 'Click to rename'}
                  >
                    <span className="text-[15px] sm:text-base lg:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 font-display truncate">
                      {displayBrand}
                    </span>
                    <Pencil className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 shrink-0 transition-colors" />
                  </button>
                  <span className="hidden lg:inline text-slate-300 dark:text-slate-700 shrink-0" aria-hidden="true">
                    /
                  </span>
                  <h1 className="hidden lg:block text-sm font-medium text-slate-500 dark:text-slate-400 truncate">
                    {activeTitle}
                  </h1>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Top Bar Sync Now + Status Indicator */}
              {(() => {
                const lastTimeLabel = store.lastTeamSyncAt
                  ? new Date(store.lastTeamSyncAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : null;
                const handleHeaderSyncClick = async () => {
                  if (!store.hasActiveTeam || !store.isEffectivelyOnline) {
                    setActiveTab('sync');
                    return;
                  }
                  if (!store.teamSettings.customFirebaseEnabled && !store.user) {
                    setActiveTab('sync');
                    return;
                  }
                  const result = await store.syncTeamNow();
                  if (!result) {
                    setActiveTab('sync');
                  }
                };
                const syncChipCls = !store.isEffectivelyOnline
                  ? 'border-amber-200 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                  : store.teamSyncStatus === 'error'
                  ? 'border-rose-200 dark:border-rose-800/80 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                  : store.teamSyncStatus === 'synced' && store.hasActiveTeam
                  ? 'border-emerald-200 dark:border-emerald-800/80 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100/70'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700';

                return (
                  <button
                    type="button"
                    onClick={() => void handleHeaderSyncClick()}
                    disabled={store.teamSyncStatus === 'syncing'}
                    title={
                      lastTimeLabel
                        ? `Last synced: ${lastTimeLabel}${store.hasActiveTeam ? ` (${store.activeTeamCode})` : ''}`
                        : store.hasActiveTeam
                        ? `Team: ${store.activeTeamCode}`
                        : lang === 'my'
                        ? 'Team Sync ချိတ်ဆက်ရန်'
                        : 'Configure Team Sync'
                    }
                    className={`inline-flex items-center justify-center gap-1.5 h-9 sm:min-h-[40px] px-2.5 sm:px-3 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 ${syncChipCls}`}
                  >
                    {!store.isEffectivelyOnline ? (
                      <WifiOff className="w-3.5 h-3.5 shrink-0" />
                    ) : store.teamSyncStatus === 'syncing' ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                    ) : store.teamSyncStatus === 'error' ? (
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    ) : store.teamSyncStatus === 'synced' && store.hasActiveTeam ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                    )}
                    <span className="hidden sm:inline">
                      {!store.isEffectivelyOnline
                        ? 'Offline'
                        : store.teamSyncStatus === 'syncing'
                        ? 'Syncing...'
                        : store.teamSyncStatus === 'synced' && store.hasActiveTeam
                        ? lastTimeLabel
                          ? `Synced · ${lastTimeLabel}`
                          : 'Synced'
                        : 'Sync Now'}
                    </span>
                  </button>
                );
              })()}

              <button
                type="button"
                onClick={() => setGuideOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 h-9 sm:min-h-[40px] px-2.5 sm:px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                aria-label={t.navGuide}
                title={t.navGuide}
              >
                <HelpCircle className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span className="hidden sm:inline">{t.guideBtn}</span>
              </button>

              <button
                type="button"
                onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
                className="inline-flex items-center justify-center gap-1.5 h-9 sm:min-h-[40px] px-2.5 sm:px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                aria-label={theme === 'dark' ? t.themeSwitchToLight : t.themeSwitchToDark}
                title={theme === 'dark' ? t.themeSwitchToLight : t.themeSwitchToDark}
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="hidden md:inline">{t.themeLight}</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-4 h-4 text-slate-600 shrink-0" />
                    <span className="hidden md:inline">{t.themeDark}</span>
                  </>
                )}
              </button>

              {primaryActionLabel && (
                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  className="inline-flex items-center gap-1 sm:gap-1.5 h-9 sm:min-h-[40px] px-3 sm:px-4 rounded-xl bg-emerald-700 text-white text-xs sm:text-sm font-medium hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  aria-label={primaryActionLabel}
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span className="sm:hidden">{mobileCompactActionLabel}</span>
                  <span className="hidden sm:inline">{primaryActionLabel}</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Google Maps Platform Quota Notice (shown only on quota error) */}
        {mapsQuotaExceeded && (
          <div className="bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-200 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 dark:text-amber-100 hover:text-amber-800 dark:hover:text-amber-50"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}

        {/* Trial Status Banner (Blue background, ~3x size, scrolling marquee) */}
        {!licenseVerified && trialDaysRemaining > 0 && (
          <div className="w-full max-w-full overflow-hidden bg-gradient-to-r from-blue-700 via-blue-600 to-blue-700 dark:from-blue-900 dark:via-blue-800 dark:to-blue-900 border-b border-blue-500/60 dark:border-blue-700 text-white px-4 sm:px-6 lg:px-8 py-5 sm:py-6 min-h-[96px] flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 shadow-sm">
            <div className="flex items-center gap-3 min-w-0 flex-1 overflow-hidden">
              <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5 text-white shrink-0" />
              </div>

              <div className="trial-marquee-container flex-1 min-w-0 overflow-hidden">
                <div className="trial-marquee-track items-center">
                  <span className="text-base sm:text-xl font-bold tracking-wide whitespace-nowrap tabular-nums pr-12">
                    {t.licenseStatusTrialPrefix}: {trialDaysRemaining} {t.licenseStatusTrialSuffix}
                    {'  ★  '}
                    {lang === 'my'
                      ? 'အမြဲတမ်း အပြည့်အဝ အသုံးပြုနိုင်ရန် လိုင်စင် (Serial Key) ဖွင့်လှစ်ပါ'
                      : 'Activate your Serial Key to unlock lifetime access'}
                  </span>
                  <span
                    className="text-base sm:text-xl font-bold tracking-wide whitespace-nowrap tabular-nums pr-12"
                    aria-hidden="true"
                  >
                    {t.licenseStatusTrialPrefix}: {trialDaysRemaining} {t.licenseStatusTrialSuffix}
                    {'  ★  '}
                    {lang === 'my'
                      ? 'အမြဲတမ်း အပြည့်အဝ အသုံးပြုနိုင်ရန် လိုင်စင် (Serial Key) ဖွင့်လှစ်ပါ'
                      : 'Activate your Serial Key to unlock lifetime access'}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowActivationScreen(true)}
              className="min-h-[44px] px-4 sm:px-5 py-2.5 rounded-xl bg-white text-blue-700 hover:bg-blue-50 text-sm font-bold shadow-xs transition-colors whitespace-nowrap shrink-0 self-end sm:self-center cursor-pointer"
            >
              {t.licenseActivateBtn}
            </button>
          </div>
        )}

        {/* Real Offline Connectivity Notice (Non-intrusive inline strip, shown ONLY when offline) */}
        {!store.isEffectivelyOnline && (
          <div className="bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-800/70 px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-xs text-amber-900 dark:text-amber-200">
              <WifiOff className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
              <span>
                <strong>{t.offlineBannerTitle}</strong> — {t.offlineBannerBody}
              </span>
            </div>
            {store.simulatedOffline && (
              <button
                type="button"
                onClick={() => void store.toggleOfflineSimulation()}
                className="text-xs font-semibold text-amber-900 dark:text-amber-200 underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                {lang === 'my' ? 'အွန်လိုင်းပြန်ဖွင့်ရန်' : 'Go Online'}
              </button>
            )}
          </div>
        )}

        {/* Active Viewport Content */}
        <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          {activeTab === 'overview' && (
            <OverviewView
              lang={lang}
              customers={store.customers}
              properties={store.properties}
              followups={store.followups}
              loading={store.loadingCloud}
              onNavigate={setActiveTab}
              onAddFollowup={openAddFollowup}
              onSelectCustomer={(c) => {
                setSelectedCustomerId(c.id);
                setActiveTab('customers');
              }}
              onCompleteFollowup={(id, note) => store.completeFollowup(id, 'completed', note)}
            />
          )}

          {activeTab === 'customers' && (
            <CustomersView
              lang={lang}
              customers={store.customers}
              properties={store.properties}
              followups={store.followups}
              loading={store.loadingCloud}
              selectedCustomerId={selectedCustomerId}
              onSelectCustomer={(c) => setSelectedCustomerId(c ? c.id : null)}
              onAddCustomer={openAddCustomer}
              onEditCustomer={openEditCustomer}
              onDeleteCustomer={store.deleteCustomer}
              onChangeStage={(id, stage) => store.updateCustomerStage(id, stage)}
              onScheduleFollowup={(customerId) => openAddFollowup(customerId)}
            />
          )}

          {activeTab === 'followups' && (
            <FollowupsView
              lang={lang}
              followups={store.followups}
              customers={store.customers}
              properties={store.properties}
              loading={store.loadingCloud}
              onAddFollowup={() => openAddFollowup()}
              onSelectCustomer={(c) => {
                setSelectedCustomerId(c.id);
                setActiveTab('customers');
              }}
              onCompleteFollowup={(id, note) => store.completeFollowup(id, 'completed', note)}
              onCancelFollowup={(id, note) => store.completeFollowup(id, 'cancelled', note)}
              onRescheduleFollowup={store.rescheduleFollowup}
              onDeleteFollowup={store.deleteFollowup}
            />
          )}

          {activeTab === 'properties' && (
            <PropertiesView
              lang={lang}
              properties={store.properties}
              customers={store.customers}
              teamMembers={store.teamMembers}
              propertyPhotosMap={store.propertyPhotosMap}
              isOnline={store.isEffectivelyOnline}
              isAdmin={store.isAdmin}
              loading={store.loadingCloud}
              onAddProperty={openAddProperty}
              onEditProperty={openEditProperty}
              onUpdateStatus={store.updatePropertyStatus}
              onPinPropertyLocation={store.updatePropertyLocation}
              onDeleteProperty={store.deleteProperty}
              onGenerateAdCopy={(prop) => setAdCopyProperty(prop)}
            />
          )}

          {activeTab === 'team' && (
            <TeamAdminView
              lang={lang}
              user={store.user}
              isAdmin={store.isAdmin}
              isSuperAdmin={store.isSuperAdmin}
              adminViewScope={store.adminViewScope}
              onChangeScope={store.setAdminViewScope}
              teamMembers={store.teamMembers}
              admins={store.admins}
              agentProfiles={store.agentProfiles}
              customers={store.customers}
              properties={store.properties}
              followups={store.followups}
              onCreateMember={store.createTeamMember}
              onUpdateMember={store.updateTeamMember}
              onToggleMember={store.toggleTeamMemberStatus}
              onDeleteMember={store.deleteTeamMember}
              onGrantAdmin={store.grantAdminAccess}
              onRevokeAdmin={store.revokeAdminAccess}
            />
          )}

          {activeTab === 'sync' && (
            <SyncCenterView
              lang={lang}
              user={store.user}
              authError={store.authError}
              browserOnline={store.browserOnline}
              simulatedOffline={store.simulatedOffline}
              isEffectivelyOnline={store.isEffectivelyOnline}
              pendingCloudWrites={store.pendingCloudWrites}
              localDraftCount={store.localDraftCount}
              isSyncingLocal={store.isSyncingLocal}
              lastSyncedAt={store.lastSyncedAt}
              customers={store.customers}
              properties={store.properties}
              followups={store.followups}
              teamSettings={store.teamSettings}
              activeTeamCode={store.activeTeamCode}
              hasActiveTeam={store.hasActiveTeam}
              teamSyncStatus={store.teamSyncStatus}
              teamSyncError={store.teamSyncError}
              teamSyncErrorCode={store.teamSyncErrorCode}
              lastTeamSyncAt={store.lastTeamSyncAt}
              lastTeamSyncSummary={store.lastTeamSyncSummary}
              customFirebaseUser={store.customFirebaseUser}
              onUpdateTeamSettings={store.updateTeamSyncSettings}
              onSyncTeamNow={store.syncTeamNow}
              onExportEncryptedBackup={store.exportEncryptedBackup}
              onImportEncryptedBackup={store.importEncryptedBackup}
              onSignInCustomFirebase={store.signInCustomTeamFirebase}
              onSignOutCustomFirebase={store.signOutCustomTeamFirebase}
              onSignIn={store.handleSignIn}
              onSignOut={store.handleSignOut}
              onSyncLocalToCloud={store.syncLocalToCloud}
              onToggleOfflineSimulation={store.toggleOfflineSimulation}
              onLoadSampleData={store.loadSampleData}
            />
          )}

          {activeTab === 'about' && (
            <AboutView
              lang={lang}
              brandName={displayBrand}
              deviceId={deviceId}
              isActivated={licenseVerified}
              trialDaysRemaining={trialDaysRemaining}
              onOpenActivation={() => setShowActivationScreen(true)}
              onLockActivation={() => {
                setManualLockActive(true);
                setManualLocked(true);
                setShowActivationScreen(true);
              }}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Thumb-Zone Navigation (56px height) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
        aria-label="Mobile Navigation"
      >
        <div className="grid grid-cols-5 h-14">
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] px-1 transition-colors cursor-pointer ${
                  active
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {item.badgeCount !== undefined && (
                    <span className="absolute -top-1.5 -right-2.5 text-[10px] font-mono font-bold text-rose-700 dark:text-rose-400">
                      {item.badgeCount}
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-medium truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <CustomerModal
        open={customerModalOpen}
        lang={lang}
        initialCustomer={editingCustomer}
        onClose={() => setCustomerModalOpen(false)}
        onSubmit={async (data) => {
          if (editingCustomer) {
            await store.updateCustomer(editingCustomer.id, data);
          } else {
            await store.createCustomer(data);
          }
        }}
      />

      <PropertyModal
        open={propertyModalOpen}
        lang={lang}
        isOnline={store.isEffectivelyOnline}
        initialProperty={editingProperty}
        initialPhotos={editingProperty ? (store.propertyPhotosMap[editingProperty.id] ?? []) : []}
        teamMembers={store.teamMembers}
        canManageTeam={!store.user || store.isAdmin}
        onOpenTeamRoster={() => {
          setPropertyModalOpen(false);
          setActiveTab('team');
        }}
        onClose={() => setPropertyModalOpen(false)}
        onSubmit={async (data, photos) => {
          if (editingProperty) {
            await store.updateProperty(editingProperty.id, data);
            await store.savePhotosForProperty(editingProperty.id, photos);
          } else {
            const created = await store.createProperty(data);
            if (photos.length > 0) {
              await store.savePhotosForProperty(created.id, photos);
            }
          }
        }}
      />

      <FollowupModal
        open={followupModalOpen}
        lang={lang}
        customers={store.customers}
        properties={store.properties}
        defaultCustomerId={followupDefaultCustomerId}
        onClose={() => setFollowupModalOpen(false)}
        onSubmit={async (data) => {
          await store.createFollowup(data);
        }}
      />

      <AdCopyModal
        open={adCopyProperty !== null}
        lang={lang}
        isOnline={store.isEffectivelyOnline}
        property={adCopyProperty}
        agencyName={displayBrand}
        teamMembers={store.teamMembers}
        onClose={() => setAdCopyProperty(null)}
      />

      <UserGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />

      {exitConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-slate-950/75 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="exit-confirm-title"
          onClick={() => setExitConfirmOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 flex items-center justify-center shrink-0">
                <LogOut className="w-5 h-5 text-rose-700 dark:text-rose-400" />
              </div>
              <div className="min-w-0 flex-1">
                <h2
                  id="exit-confirm-title"
                  className="text-base font-bold text-slate-900 dark:text-slate-100 font-display"
                >
                  {t.exitConfirmTitle}
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {t.exitConfirmBody}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setExitConfirmOpen(false)}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={handleConfirmExit}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>{t.exitConfirmAction}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CrmWorkspace />
    </ErrorBoundary>
  );
}
