import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CalendarClock,
  Check,
  Cloud,
  CloudOff,
  Info,
  Languages,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Pencil,
  Plus,
  ShieldCheck,
  User as UserIcon,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { AboutView } from './components/AboutView';
import { CustomerModal } from './components/CustomerModal';
import { CustomersView } from './components/CustomersView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FollowupModal } from './components/FollowupModal';
import { FollowupsView } from './components/FollowupsView';
import { LoginView } from './components/LoginView';
import { OverviewView } from './components/OverviewView';
import { PropertiesView } from './components/PropertiesView';
import { PropertyModal } from './components/PropertyModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SyncCenterView } from './components/SyncCenterView';
import { TeamAdminView } from './components/TeamAdminView';
import { useCrmStore } from './hooks/useCrmStore';
import { ACCOUNT_ROLE_LABELS, COPY } from './lib/i18n';
import { getTodayISO } from './lib/validation';
import type { AccountRole, ActiveTab, Customer, Language, Property } from './types/crm';

function CrmWorkspace() {
  const store = useCrmStore();
  const [lang, setLang] = useState<Language>(() => {
    try {
      return localStorage.getItem('santhitmyay_lang') === 'en' ? 'en' : 'my';
    } catch {
      return 'my';
    }
  });
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);

  // Modal states
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  const [propertyModalOpen, setPropertyModalOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);

  const [followupModalOpen, setFollowupModalOpen] = useState(false);
  const [followupDefaultCustomerId, setFollowupDefaultCustomerId] = useState<string | undefined>(
    undefined
  );

  // Inline brand rename state in header
  const [isEditingBrand, setIsEditingBrand] = useState(false);
  const [brandDraft, setBrandDraft] = useState('');

  // Mobile slide-over navigation drawer state
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Exit confirmation and exited state
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [hasExited, setHasExited] = useState(false);

  // Login screen & offline bypass state
  const [offlineBypass, setOfflineBypass] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('santhitmyay_offline_mode') === '1';
    } catch {
      return false;
    }
  });
  const [requestedLoginRole, setRequestedLoginRole] = useState<AccountRole | null>(null);
  const [dismissedRoleNotice, setDismissedRoleNotice] = useState(false);

  // Google Maps Platform quota-exceeded banner state (Case A demo key Tier-2)
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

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

  const accountNavLabel = store.user
    ? store.accountRole === 'admin'
      ? lang === 'my'
        ? 'Admin နှင့် အဖွဲ့'
        : 'Admin & Team'
      : store.accountRole === 'team'
      ? lang === 'my'
        ? 'Team နှင့် အကောင့်'
        : 'Team & Account'
      : lang === 'my'
      ? 'ကျွန်ုပ်၏ အကောင့်'
      : 'My Account'
    : t.navTeam;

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
    {
      key: 'team',
      label: accountNavLabel,
      icon:
        store.user && store.accountRole === 'admin'
          ? ShieldCheck
          : store.user && store.accountRole === 'team'
          ? Users
          : UserIcon,
    },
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
    } else {
      openAddCustomer();
    }
  };

  const primaryActionLabel =
    activeTab === 'properties'
      ? t.addProperty
      : activeTab === 'followups' && store.customers.length > 0
      ? t.addFollowup
      : t.addCustomer;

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

  const handleLoginWithRole = async (intendedRole: AccountRole) => {
    setRequestedLoginRole(intendedRole);
    setDismissedRoleNotice(false);
    await store.handleSignIn();
  };

  const handleContinueOffline = () => {
    setOfflineBypass(true);
    try {
      sessionStorage.setItem('santhitmyay_offline_mode', '1');
    } catch {
      // ignore
    }
  };

  const handleOpenLoginScreen = () => {
    setMobileMenuOpen(false);
    setOfflineBypass(false);
    try {
      sessionStorage.removeItem('santhitmyay_offline_mode');
    } catch {
      // ignore
    }
  };

  const handleSignOutToLogin = async () => {
    setMobileMenuOpen(false);
    setRequestedLoginRole(null);
    setDismissedRoleNotice(false);
    await store.handleSignOut();
    setOfflineBypass(false);
    try {
      sessionStorage.removeItem('santhitmyay_offline_mode');
    } catch {
      // ignore
    }
  };

  const showRoleMismatchNotice =
    Boolean(store.user) &&
    store.roleCheckReady &&
    !dismissedRoleNotice &&
    ((requestedLoginRole === 'admin' && store.accountRole !== 'admin') ||
      (requestedLoginRole === 'team' && store.accountRole === 'user'));

  const currentRoleLabel = store.user
    ? ACCOUNT_ROLE_LABELS[store.accountRole][lang]
    : lang === 'my'
    ? 'Offline User'
    : 'Offline User';

  const currentRoleBadgeColor = !store.user
    ? 'bg-amber-50 text-amber-800 border-amber-200'
    : store.accountRole === 'admin'
    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
    : store.accountRole === 'team'
    ? 'bg-sky-50 text-sky-800 border-sky-200'
    : 'bg-slate-100 text-slate-700 border-slate-200';

  if (hasExited) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center p-6 pt-safe-mobile pb-safe">
        <div className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl shadow-sm p-6 text-center space-y-5">
          <img
            src="/icon-192.png"
            alt={displayBrand}
            className="w-16 h-16 mx-auto rounded-2xl border border-slate-100 shadow-xs object-cover"
          />
          <div className="space-y-2">
            <h1 className="text-lg font-bold text-slate-900 font-display">{t.exitedTitle}</h1>
            <p className="text-sm text-slate-500 leading-relaxed">{t.exitedDesc}</p>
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

  if (!store.authReady) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center p-6 pt-safe-mobile pb-safe">
        <div className="text-center space-y-3">
          <img
            src="/icon-192.png"
            alt={displayBrand}
            className="w-14 h-14 mx-auto rounded-2xl border border-slate-200 shadow-xs object-cover animate-pulse"
          />
          <p className="text-xs font-medium text-slate-500">{displayBrand}</p>
        </div>
      </div>
    );
  }

  if (!store.user && !offlineBypass) {
    return (
      <LoginView
        lang={lang}
        brandName={displayBrand}
        browserOnline={store.browserOnline}
        authError={store.authError}
        onToggleLanguage={toggleLanguage}
        onSignIn={handleLoginWithRole}
        onContinueOffline={handleContinueOffline}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Sidebar Navigation (248px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[248px] lg:shrink-0 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="px-5 h-16 flex items-center justify-between gap-2 border-b border-slate-100">
          <span className="text-lg font-bold tracking-tight text-slate-900 font-display truncate">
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
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badgeCount !== undefined && (
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      active ? 'text-emerald-300' : 'text-rose-700 font-semibold'
                    }`}
                  >
                    {item.badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer: Account Role + Sync Summary + Login/Switch + Language + PWA + Exit */}
        <div className="p-4 border-t border-slate-100 space-y-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('team')}
            className="w-full text-left px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80 hover:border-slate-300 transition-colors cursor-pointer space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-semibold ${currentRoleBadgeColor}`}
              >
                {currentRoleLabel}
              </span>
              {!store.isEffectivelyOnline ? (
                <WifiOff className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              ) : store.isCloudMode ? (
                <Cloud className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              ) : (
                <CloudOff className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              )}
            </div>
            <p className="text-[11px] text-slate-600 truncate">
              {store.user ? store.user.email || store.user.displayName : t.syncOfflineLocal}
            </p>
          </button>

          {store.user ? (
            <button
              type="button"
              onClick={() => void handleSignOutToLogin()}
              className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t.switchAccount}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleOpenLoginScreen}
              className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" />
              <span>{t.loginButton}</span>
            </button>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLanguage}
              className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Languages className="w-3.5 h-3.5" />
              <span>{lang === 'my' ? 'English' : 'မြန်မာ'}</span>
            </button>
          </div>

          <PWAInstallButton lang={lang} compact />

          <button
            type="button"
            onClick={openExitConfirm}
            className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50/70 text-xs font-semibold text-rose-700 hover:bg-rose-100/80 hover:border-rose-300 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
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
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside
            className="relative w-[280px] max-w-[84vw] bg-white h-full shadow-2xl flex flex-col pt-safe-mobile pb-safe z-10"
            aria-label="Mobile Menu"
          >
            <div className="px-4 h-14 flex items-center justify-between gap-2 border-b border-slate-100 shrink-0">
              <span className="text-base font-bold tracking-tight text-slate-900 font-display truncate">
                {displayBrand}
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 transition-colors cursor-pointer"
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
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badgeCount !== undefined && (
                      <span
                        className={`text-xs font-mono tabular-nums ${
                          active ? 'text-emerald-300' : 'text-rose-700 font-semibold'
                        }`}
                      >
                        {item.badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="p-4 border-t border-slate-100 space-y-2.5 shrink-0">
              <button
                type="button"
                onClick={() => navigateFromMobileMenu('team')}
                className="w-full text-left px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80 hover:border-slate-300 transition-colors cursor-pointer space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-semibold ${currentRoleBadgeColor}`}
                  >
                    {currentRoleLabel}
                  </span>
                  {!store.isEffectivelyOnline ? (
                    <WifiOff className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                  ) : store.isCloudMode ? (
                    <Cloud className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  ) : (
                    <CloudOff className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  )}
                </div>
                <p className="text-[11px] text-slate-600 truncate">
                  {store.user ? store.user.email || store.user.displayName : t.syncOfflineLocal}
                </p>
              </button>

              {store.user ? (
                <button
                  type="button"
                  onClick={() => void handleSignOutToLogin()}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>{t.switchAccount}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleOpenLoginScreen}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogIn className="w-4 h-4 shrink-0" />
                  <span>{t.loginButton}</span>
                </button>
              )}

              <button
                type="button"
                onClick={toggleLanguage}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Languages className="w-4 h-4" />
                <span>{lang === 'my' ? 'Switch to English (EN)' : 'မြန်မာဘာသာသို့ ပြောင်းရန်'}</span>
              </button>

              <PWAInstallButton lang={lang} compact />

              <button
                type="button"
                onClick={openExitConfirm}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-rose-200 bg-rose-50/70 text-xs font-semibold text-rose-700 hover:bg-rose-100/80 hover:border-rose-300 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>{t.exitApp}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-[248px] flex flex-col min-h-screen">
        {/* Top Bar (Safe-area notch clearance + spacious 56px mobile / 64px desktop bar) */}
        <header className="sticky top-0 z-20 pt-safe-mobile bg-white/95 backdrop-blur-md border-b border-slate-200 px-3.5 sm:px-6 lg:px-8">
          <div className="h-14 lg:h-16 flex items-center justify-between gap-2.5 sm:gap-4">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden min-h-[40px] min-w-[40px] -ml-1 inline-flex items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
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
                    className="min-w-0 flex-1 h-9 px-3 text-sm font-semibold text-slate-900 bg-slate-50 border border-emerald-600 rounded-lg focus:outline-none"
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
                    className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors shrink-0 cursor-pointer"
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
                    className="group inline-flex items-center gap-1.5 min-w-0 max-w-full rounded-lg py-1 px-1.5 -ml-1 hover:bg-slate-100 transition-colors cursor-pointer"
                    title={lang === 'my' ? 'နာမည်ပြောင်းရန် နှိပ်ပါ' : 'Click to rename'}
                  >
                    <span className="text-[15px] sm:text-base lg:text-lg font-bold tracking-tight text-slate-900 font-display truncate">
                      {displayBrand}
                    </span>
                    <Pencil className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-700 shrink-0 transition-colors" />
                  </button>
                  <span className="hidden lg:inline text-slate-300 shrink-0" aria-hidden="true">
                    /
                  </span>
                  <h1 className="hidden lg:block text-sm font-medium text-slate-500 truncate">
                    {activeTitle}
                  </h1>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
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
            </div>
          </div>
        </header>

        {/* Google Maps Platform Quota Notice (shown only on quota error) */}
        {mapsQuotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}

        {/* Role Mismatch Notice when requested login tier requires Admin assignment */}
        {showRoleMismatchNotice && (
          <div className="bg-sky-50 border-b border-sky-200 px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-3">
            <p className="text-xs text-sky-900 leading-relaxed">
              {lang === 'my'
                ? `သင့်အကောင့်သည် လက်ရှိတွင် ${ACCOUNT_ROLE_LABELS[store.accountRole].my} အဆင့်ဖြစ်ပါသည်။ ${
                    requestedLoginRole ? ACCOUNT_ROLE_LABELS[requestedLoginRole].my : ''
                  } ခွင့်ပြုချက်ရယူရန် အကောင့်စာမျက်နှာမှ သင့် UID ကို Admin ထံ ပေးပို့ပါ။`
                : `Signed in as ${ACCOUNT_ROLE_LABELS[store.accountRole].en}. To unlock ${
                    requestedLoginRole ? ACCOUNT_ROLE_LABELS[requestedLoginRole].en : ''
                  } permissions, share your Account UID from the Account page with an Admin.`}
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('team');
                  setDismissedRoleNotice(true);
                }}
                className="text-xs font-semibold text-sky-800 underline whitespace-nowrap cursor-pointer"
              >
                {lang === 'my' ? 'UID ကြည့်ရန်' : 'View UID'}
              </button>
              <button
                type="button"
                onClick={() => setDismissedRoleNotice(true)}
                className="p-1 text-sky-700 hover:text-sky-900 cursor-pointer"
                aria-label={t.close}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Real Offline Connectivity Notice (Non-intrusive inline strip, shown ONLY when offline) */}
        {!store.isEffectivelyOnline && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-xs text-amber-900">
              <WifiOff className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                <strong>{t.offlineBannerTitle}</strong> — {t.offlineBannerBody}
              </span>
            </div>
            {store.simulatedOffline && (
              <button
                type="button"
                onClick={() => void store.toggleOfflineSimulation()}
                className="text-xs font-semibold text-amber-900 underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                {lang === 'my' ? 'အွန်လိုင်းပြန်ဖွင့်ရန်' : 'Go Online'}
              </button>
            )}
          </div>
        )}

        {/* Active Viewport Content */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10 max-w-7xl w-full mx-auto">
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
              propertyPhotosMap={store.propertyPhotosMap}
              isOnline={store.isEffectivelyOnline}
              isAdmin={store.isAdmin}
              currentUserId={store.user?.uid ?? null}
              loading={store.loadingCloud}
              onAddProperty={openAddProperty}
              onEditProperty={openEditProperty}
              onUpdateStatus={store.updatePropertyStatus}
              onPinPropertyLocation={store.updatePropertyLocation}
              onDeleteProperty={store.deleteProperty}
            />
          )}

          {activeTab === 'team' && (
            <TeamAdminView
              lang={lang}
              user={store.user}
              accountRole={store.accountRole}
              isAdmin={store.isAdmin}
              isTeamAccount={store.isTeamAccount}
              isSuperAdmin={store.isSuperAdmin}
              adminViewScope={store.adminViewScope}
              onChangeScope={store.setAdminViewScope}
              teamMembers={store.teamMembers}
              admins={store.admins}
              teamAccounts={store.teamAccounts}
              agentProfiles={store.agentProfiles}
              customers={store.customers}
              properties={store.properties}
              followups={store.followups}
              onOpenLogin={handleOpenLoginScreen}
              onSignOut={handleSignOutToLogin}
              onCreateMember={store.createTeamMember}
              onUpdateMember={store.updateTeamMember}
              onToggleMember={store.toggleTeamMemberStatus}
              onDeleteMember={store.deleteTeamMember}
              onGrantAdmin={store.grantAdminAccess}
              onRevokeAdmin={store.revokeAdminAccess}
              onGrantTeam={store.grantTeamAccess}
              onRevokeTeam={store.revokeTeamAccess}
              onSetAccountRole={store.setUserAccountRole}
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
              onSignIn={store.handleSignIn}
              onSignOut={handleSignOutToLogin}
              onSyncLocalToCloud={store.syncLocalToCloud}
              onToggleOfflineSimulation={store.toggleOfflineSimulation}
              onLoadSampleData={store.loadSampleData}
            />
          )}

          {activeTab === 'about' && <AboutView lang={lang} brandName={displayBrand} />}
        </main>
      </div>

      {/* Mobile Fixed Bottom Thumb-Zone Navigation (56px height) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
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
                  active ? 'text-emerald-700' : 'text-slate-500'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {item.badgeCount !== undefined && (
                    <span className="absolute -top-1.5 -right-2.5 text-[10px] font-mono font-bold text-rose-700">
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

      {exitConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="exit-confirm-title"
          onClick={() => setExitConfirmOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                <LogOut className="w-5 h-5 text-rose-700" />
              </div>
              <div className="min-w-0 flex-1">
                <h2
                  id="exit-confirm-title"
                  className="text-base font-bold text-slate-900 font-display"
                >
                  {t.exitConfirmTitle}
                </h2>
                <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                  {t.exitConfirmBody}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setExitConfirmOpen(false)}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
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
