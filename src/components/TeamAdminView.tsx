import React, { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Copy,
  LogIn,
  LogOut,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  User as UserIcon,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  ACCOUNT_ROLE_LABELS,
  COPY,
  TEAM_ROLE_LABELS,
  TEAM_STATUS_LABELS,
} from '../lib/i18n';
import {
  FIELD_LIMITS,
  isValidSafeId,
  TEAM_ROLES,
  TEAM_STATUSES,
  validateTeamMemberInput,
} from '../lib/validation';
import type {
  AccountRole,
  AdminRecord,
  AgentProfileRecord,
  Customer,
  Followup,
  Language,
  Property,
  TeamAccountRecord,
  TeamMember,
  TeamMemberInput,
  TeamMemberStatus,
  TeamRole,
} from '../types/crm';

interface TeamAdminViewProps {
  lang: Language;
  user: User | null;
  accountRole: AccountRole;
  isAdmin: boolean;
  isTeamAccount: boolean;
  isSuperAdmin: boolean;
  adminViewScope: 'all' | 'mine';
  onChangeScope: (scope: 'all' | 'mine') => void;
  teamMembers: TeamMember[];
  admins: AdminRecord[];
  teamAccounts: TeamAccountRecord[];
  agentProfiles: AgentProfileRecord[];
  customers: Customer[];
  properties: Property[];
  followups: Followup[];
  onOpenLogin: () => void;
  onSignOut: () => Promise<void>;
  onCreateMember: (data: TeamMemberInput) => Promise<TeamMember>;
  onUpdateMember: (id: string, data: TeamMemberInput) => Promise<void>;
  onToggleMember: (id: string, status: TeamMemberStatus, role: TeamRole) => Promise<void>;
  onDeleteMember: (id: string) => Promise<void>;
  onGrantAdmin: (uid: string, displayName: string, email: string) => Promise<void>;
  onRevokeAdmin: (uid: string) => Promise<void>;
  onGrantTeam: (uid: string, displayName: string, email: string) => Promise<void>;
  onRevokeTeam: (uid: string) => Promise<void>;
  onSetAccountRole: (
    uid: string,
    role: AccountRole,
    displayName: string,
    email: string
  ) => Promise<void>;
}

function emptyMemberForm(): TeamMemberInput {
  return {
    name: '',
    phone: '',
    email: '',
    role: 'agent',
    status: 'active',
    linkedUid: '',
    notes: '',
  };
}

export const TeamAdminView: React.FC<TeamAdminViewProps> = ({
  lang,
  user,
  accountRole,
  isAdmin,
  isTeamAccount,
  isSuperAdmin,
  adminViewScope,
  onChangeScope,
  teamMembers,
  admins,
  teamAccounts,
  agentProfiles,
  customers,
  properties,
  followups,
  onOpenLogin,
  onSignOut,
  onCreateMember,
  onUpdateMember,
  onToggleMember,
  onDeleteMember,
  onGrantAdmin,
  onRevokeAdmin,
  onGrantTeam,
  onRevokeTeam,
  onSetAccountRole,
}) => {
  const t = COPY[lang];
  const [formOpen, setFormOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [form, setForm] = useState<TeamMemberInput>(emptyMemberForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [manualRoleTarget, setManualRoleTarget] = useState<'admin' | 'team'>('team');
  const [manualUid, setManualUid] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualEmail, setManualEmail] = useState('');
  const [roleActionError, setRoleActionError] = useState<string | null>(null);
  const [updatingRoleUid, setUpdatingRoleUid] = useState<string | null>(null);
  const [copiedUid, setCopiedUid] = useState(false);

  const adminUidSet = useMemo(() => new Set(admins.map((a) => a.userId)), [admins]);
  const teamUidSet = useMemo(() => new Set(teamAccounts.map((tm) => tm.userId)), [teamAccounts]);

  // Count records per ownerId for quick agent performance overview
  const agentStatsMap = useMemo(() => {
    const map = new Map<string, { customers: number; properties: number; followups: number }>();
    const bump = (ownerId: string, key: 'customers' | 'properties' | 'followups') => {
      const cur = map.get(ownerId) ?? { customers: 0, properties: 0, followups: 0 };
      cur[key] += 1;
      map.set(ownerId, cur);
    };
    customers.forEach((c) => bump(c.ownerId, 'customers'));
    properties.forEach((p) => bump(p.ownerId, 'properties'));
    followups.forEach((f) => bump(f.ownerId, 'followups'));
    return map;
  }, [customers, properties, followups]);

  const openAddMember = () => {
    setEditingMember(null);
    setForm(emptyMemberForm());
    setFormError(null);
    setFormOpen(true);
  };

  const openEditMember = (m: TeamMember) => {
    setEditingMember(m);
    setForm({
      name: m.name,
      phone: m.phone,
      email: m.email,
      role: m.role,
      status: m.status,
      linkedUid: m.linkedUid,
      notes: m.notes,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmitMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateTeamMemberInput(form);
    if (err) {
      setFormError(err === 'EMAIL_INVALID' ? t.validationEmail : t.validationName);
      return;
    }
    setSaving(true);
    try {
      if (editingMember) {
        await onUpdateMember(editingMember.id, form);
      } else {
        await onCreateMember(form);
      }
      setFormOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleGrantManualRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setRoleActionError(null);
    const cleanUid = manualUid.trim();
    if (!isValidSafeId(cleanUid)) {
      setRoleActionError(
        lang === 'my'
          ? 'မှန်ကန်သော Firebase User UID ထည့်သွင်းပါ။'
          : 'Please enter a valid Firebase User UID.'
      );
      return;
    }
    if (manualRoleTarget === 'admin') {
      await onGrantAdmin(cleanUid, manualName.trim() || 'Admin Account', manualEmail.trim());
    } else {
      await onGrantTeam(cleanUid, manualName.trim() || 'Team Account', manualEmail.trim());
    }
    setManualUid('');
    setManualName('');
    setManualEmail('');
  };

  const handleAssignUserRole = async (
    targetUid: string,
    nextRole: AccountRole,
    displayName: string,
    email: string
  ) => {
    setUpdatingRoleUid(targetUid);
    try {
      await onSetAccountRole(targetUid, nextRole, displayName, email);
    } finally {
      setUpdatingRoleUid(null);
    }
  };

  const copyMyUid = async () => {
    if (!user?.uid) return;
    try {
      await navigator.clipboard.writeText(user.uid);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      // ignore
    }
  };

  const canManageRoster = !user || isAdmin;
  const canViewRoster = !user || isAdmin || isTeamAccount;

  const roleBadgeClass = !user
    ? 'bg-amber-50 text-amber-800 border-amber-200'
    : accountRole === 'admin'
    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
    : accountRole === 'team'
    ? 'bg-sky-50 text-sky-800 border-sky-200'
    : 'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Active Account Role & Scope Banner */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                !user
                  ? 'bg-amber-100 text-amber-800'
                  : accountRole === 'admin'
                  ? 'bg-emerald-700 text-white'
                  : accountRole === 'team'
                  ? 'bg-sky-700 text-white'
                  : 'bg-slate-900 text-white'
              }`}
            >
              {accountRole === 'admin' && user ? (
                <ShieldCheck className="w-5 h-5" />
              ) : accountRole === 'team' && user ? (
                <Users className="w-5 h-5" />
              ) : (
                <UserIcon className="w-5 h-5" />
              )}
            </div>
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold text-slate-900">
                  {user
                    ? isSuperAdmin
                      ? lang === 'my'
                        ? 'Admin အကောင့် (Super Admin)'
                        : 'Admin Account (Super Admin)'
                      : ACCOUNT_ROLE_LABELS[accountRole][lang]
                    : lang === 'my'
                    ? 'Offline User မုဒ်'
                    : 'Offline Local User Mode'}
                </h2>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-lg border text-[11px] font-semibold ${roleBadgeClass}`}
                >
                  {user ? accountRole.toUpperCase() : 'OFFLINE'}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {user ? (
                  accountRole === 'admin' ? (
                    lang === 'my'
                      ? 'Admin အကောင့်အနေဖြင့် အဖွဲ့သားအားလုံး၏ ဖောက်သည်၊ အိမ်ခြံမြေနှင့် Follow-up များကို စီမံနိုင်ပြီး အခြားအကောင့်များကို Admin / Team / User အဖြစ် သတ်မှတ်နိုင်ပါသည်။'
                      : 'As an Admin Account, you oversee all agency data, manage the team roster, and assign Admin, Team, or User roles.'
                  ) : accountRole === 'team' ? (
                    lang === 'my'
                      ? 'Team အကောင့်အနေဖြင့် အဖွဲ့လိုက် မျှဝေထားသော အိမ်ခြံမြေစာရင်းများနှင့် အဖွဲ့သားစာရင်းကို ကြည့်ရှုနိုင်ပြီး မိမိကိုယ်ပိုင် ဖောက်သည်များကို လုံခြုံစွာ စီမံနိုင်ပါသည်။'
                      : 'As a Team Account, you can browse shared agency property listings and the team directory while keeping your client leads private.'
                  ) : (
                    lang === 'my'
                      ? 'User အကောင့်အနေဖြင့် မိမိကိုယ်ပိုင် ဖောက်သည်၊ Follow-up နှင့် အိမ်ခြံမြေစာရင်းများကိုသာ သီးသန့်လုံခြုံစွာ မြင်/ပြင်ခွင့်ရှိပါသည်။ Team သို့မဟုတ် Admin အကောင့်ပြောင်းလိုပါက အောက်ပါ UID ကို Admin ထံ ပေးပို့ပါ။'
                      : 'As a User Account, your clients, follow-ups, and properties are strictly private to you. Share your UID below with an Admin to upgrade to Team or Admin access.'
                  )
                ) : lang === 'my' ? (
                  'Admin Account, Team Account, သို့မဟုတ် User Account ဖြင့် Cloud Sync အသုံးပြုရန် အကောင့်ဝင်ရောက်ပါ။'
                ) : (
                  'Log in with Google to activate Admin, Team, or User Account permissions and Cloud Sync.'
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {!user ? (
              <button
                type="button"
                onClick={onOpenLogin}
                className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>{t.loginButton}</span>
              </button>
            ) : (
              <>
                {(isAdmin || isTeamAccount) && (
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                    <button
                      type="button"
                      onClick={() => onChangeScope('all')}
                      className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                        adminViewScope === 'all'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {isAdmin
                        ? lang === 'my'
                          ? 'အဖွဲ့အားလုံး ဒေတာ'
                          : 'All Team Data'
                        : lang === 'my'
                        ? 'အဖွဲ့ အိမ်ခြံမြေအားလုံး'
                        : 'Shared Properties'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeScope('mine')}
                      className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                        adminViewScope === 'mine'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {lang === 'my' ? 'ကျွန်ုပ်၏ ဒေတာသာ' : 'My Records Only'}
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-medium cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{t.switchAccount}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* User UID display for easy RBAC assignment */}
        {user && (
          <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="min-w-0">
              <span className="text-slate-500">
                {lang === 'my' ? 'သင့်အကောင့် UID: ' : 'Your Account UID: '}
              </span>
              <span className="font-mono text-slate-800 break-all">{user.uid}</span>
              {user.email && <span className="text-slate-400 ml-2">({user.email})</span>}
            </div>
            <button
              type="button"
              onClick={() => void copyMyUid()}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium shrink-0 cursor-pointer"
            >
              {copiedUid ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  <span className="text-emerald-700">{t.aboutCopied}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>{lang === 'my' ? 'UID ကူးယူရန်' : 'Copy UID'}</span>
                </>
              )}
            </button>
          </div>
        )}
        {/* 3-Tier Account Permissions Summary */}
        <div className="pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-3">
          {(
            [
              {
                role: 'admin' as AccountRole,
                icon: ShieldCheck,
                color: 'text-emerald-700',
                descMy: 'ဒေတာအားလုံး စီမံခွင့် + အဖွဲ့သားစာရင်း + Admin/Team/User ခွင့်ပြုခွင့်',
                descEn: 'All team records + roster CRUD + assign Admin/Team/User roles',
              },
              {
                role: 'team' as AccountRole,
                icon: Users,
                color: 'text-sky-700',
                descMy: 'အဖွဲ့ အိမ်ခြံမြေအားလုံး ကြည့်ရှုခွင့် + အဖွဲ့သားစာရင်း + ကိုယ်ပိုင်ဖောက်သည်',
                descEn: 'Shared agency properties + team directory + private client leads',
              },
              {
                role: 'user' as AccountRole,
                icon: UserIcon,
                color: 'text-slate-700',
                descMy: 'မိမိကိုယ်ပိုင် ဖောက်သည်၊ Follow-up နှင့် အိမ်ခြံမြေစာရင်းများသာ',
                descEn: 'Strictly private personal leads, follow-ups, and property listings',
              },
            ]
          ).map((tier) => {
            const TierIcon = tier.icon;
            const isCurrent = Boolean(user) && accountRole === tier.role;
            return (
              <div
                key={tier.role}
                className={`rounded-xl border p-3.5 space-y-1 ${
                  isCurrent
                    ? 'bg-slate-50 border-slate-400'
                    : 'bg-white border-slate-200/80'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`inline-flex items-center gap-1.5 text-xs font-bold ${tier.color}`}>
                    <TierIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>{ACCOUNT_ROLE_LABELS[tier.role][lang]}</span>
                  </span>
                  {isCurrent && (
                    <span className="text-[10px] font-semibold text-emerald-700">
                      {lang === 'my' ? 'လက်ရှိ' : 'Current'}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  {lang === 'my' ? tier.descMy : tier.descEn}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Admin-Only: Signed-In Accounts & 3-Tier Role Assignment */}
      {user && isAdmin && (
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {lang === 'my'
                  ? 'ဝင်ရောက်ထားသော အကောင့်များ (Admin / Team / User သတ်မှတ်ရန်)'
                  : 'Signed-In Accounts (Admin / Team / User Roles)'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === 'my'
                  ? 'Google ဖြင့် ဝင်ထားသော အကောင့်တစ်ခုချင်းစီကို Admin, Team သို့မဟုတ် User အကောင့်အဖြစ် တိုက်ရိုက်သတ်မှတ်နိုင်ပါသည်။'
                  : 'Assign any signed-in Google account to Admin, Team, or User Account directly in Firestore.'}
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500 tabular-nums shrink-0">
              {agentProfiles.length} {lang === 'my' ? 'ဦး' : 'users'}
            </span>
          </div>

          {agentProfiles.length > 0 && (
            <ul className="divide-y divide-slate-100">
              {agentProfiles.map((prof) => {
                const isSelf = prof.uid === user.uid;
                const currentRole: AccountRole =
                  adminUidSet.has(prof.uid) || (isSelf && isSuperAdmin)
                    ? 'admin'
                    : teamUidSet.has(prof.uid)
                    ? 'team'
                    : 'user';
                const stats = agentStatsMap.get(prof.uid) ?? {
                  customers: 0,
                  properties: 0,
                  followups: 0,
                };
                const busy = updatingRoleUid === prof.uid;

                return (
                  <li
                    key={prof.uid}
                    className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {prof.displayName}
                        </p>
                        <span
                          className={`text-xs font-semibold ${
                            currentRole === 'admin'
                              ? 'text-emerald-700'
                              : currentRole === 'team'
                              ? 'text-sky-700'
                              : 'text-slate-500'
                          }`}
                        >
                          {ACCOUNT_ROLE_LABELS[currentRole][lang]}
                        </span>
                      </div>
                      <p className="text-xs font-mono text-slate-400 truncate">{prof.uid}</p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {t.navCustomers}: {stats.customers} · {t.navProperties}: {stats.properties}{' '}
                        · {t.navFollowups}: {stats.followups}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl shrink-0">
                      {(['admin', 'team', 'user'] as AccountRole[]).map((roleOption) => {
                        const selected = currentRole === roleOption;
                        const disabled = busy || (isSelf && isSuperAdmin && roleOption !== 'admin');
                        return (
                          <button
                            key={roleOption}
                            type="button"
                            disabled={disabled || selected}
                            onClick={() =>
                              void handleAssignUserRole(
                                prof.uid,
                                roleOption,
                                prof.displayName,
                                ''
                              )
                            }
                            className={`px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:cursor-default ${
                              selected
                                ? roleOption === 'admin'
                                  ? 'bg-emerald-700 text-white shadow-xs'
                                  : roleOption === 'team'
                                  ? 'bg-sky-700 text-white shadow-xs'
                                  : 'bg-slate-900 text-white shadow-xs'
                                : 'text-slate-600 hover:text-slate-900 disabled:opacity-40'
                            }`}
                          >
                            {roleOption === 'admin'
                              ? 'Admin'
                              : roleOption === 'team'
                              ? 'Team'
                              : 'User'}
                          </button>
                        );
                      })}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Manual Grant Admin / Team by UID */}
          <form
            onSubmit={handleGrantManualRole}
            className="px-6 py-4 bg-slate-50/70 border-t border-slate-100 space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-700">
                {lang === 'my'
                  ? 'UID ဖြင့် Admin / Team အကောင့် တိုက်ရိုက်ခွင့်ပြုရန်'
                  : 'Grant Admin or Team Account by User UID'}
              </p>
              <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl self-start">
                <button
                  type="button"
                  onClick={() => setManualRoleTarget('team')}
                  className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                    manualRoleTarget === 'team'
                      ? 'bg-sky-700 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {ACCOUNT_ROLE_LABELS.team[lang]}
                </button>
                <button
                  type="button"
                  onClick={() => setManualRoleTarget('admin')}
                  className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                    manualRoleTarget === 'admin'
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {ACCOUNT_ROLE_LABELS.admin[lang]}
                </button>
              </div>
            </div>

            {roleActionError && (
              <p className="text-xs text-rose-700 font-medium">{roleActionError}</p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={manualUid}
                onChange={(e) => setManualUid(e.target.value)}
                placeholder="Firebase User UID *"
                className="min-h-[42px] px-3 text-xs font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
              />
              <input
                type="text"
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder={lang === 'my' ? 'အမည်' : 'Display Name'}
                className="min-h-[42px] px-3 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
              />
              <div className="flex items-center gap-2">
                <input
                  type="email"
                  value={manualEmail}
                  onChange={(e) => setManualEmail(e.target.value)}
                  placeholder="Email (optional)"
                  className="min-w-0 flex-1 min-h-[42px] px-3 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
                />
                <button
                  type="submit"
                  className="min-h-[42px] px-3.5 rounded-xl bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {lang === 'my' ? 'ခွင့်ပြုမည်' : 'Grant'}
                </button>
              </div>
            </div>

            {(admins.length > 0 || teamAccounts.length > 0) && (
              <div className="pt-2 grid grid-cols-1 md:grid-cols-2 gap-3">
                {admins.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-emerald-800">
                      {lang === 'my'
                        ? 'Admin အကောင့်များ (/admins)'
                        : 'Admin Accounts (/admins)'}
                    </p>
                    <div className="divide-y divide-slate-200/70 bg-white border border-slate-200 rounded-xl">
                      {admins.map((adm) => (
                        <div
                          key={adm.userId}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-slate-900">{adm.displayName}</span>
                            {adm.email && <span className="text-slate-500 ml-2">{adm.email}</span>}
                            <p className="font-mono text-[11px] text-slate-400 truncate">
                              {adm.userId}
                            </p>
                          </div>
                          {adm.userId !== user.uid && (
                            <button
                              type="button"
                              onClick={() => void onRevokeAdmin(adm.userId)}
                              className="text-xs text-rose-700 hover:underline shrink-0 cursor-pointer"
                            >
                              {lang === 'my' ? 'ဖြုတ်ရန်' : 'Remove'}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {teamAccounts.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-sky-800">
                      {lang === 'my'
                        ? 'Team အကောင့်များ (/team_accounts)'
                        : 'Team Accounts (/team_accounts)'}
                    </p>
                    <div className="divide-y divide-slate-200/70 bg-white border border-slate-200 rounded-xl">
                      {teamAccounts.map((tm) => (
                        <div
                          key={tm.userId}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-slate-900">{tm.displayName}</span>
                            {tm.email && <span className="text-slate-500 ml-2">{tm.email}</span>}
                            <p className="font-mono text-[11px] text-slate-400 truncate">
                              {tm.userId}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void onRevokeTeam(tm.userId)}
                            className="text-xs text-rose-700 hover:underline shrink-0 cursor-pointer"
                          >
                            {lang === 'my' ? 'ဖြုတ်ရန်' : 'Remove'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </form>
        </section>
      )}

      {/* Agency Team Roster (Admins: full CRUD, Team Accounts: read-only, Local Mode: editable) */}
      {canViewRoster && (
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {lang === 'my' ? 'အဖွဲ့သား / အကျိုးဆောင် စာရင်း' : 'Agency Team Roster'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === 'my'
                  ? 'လုပ်ငန်းအတွင်းရှိ အကျိုးဆောင်များနှင့် Admin များ၏ ဆက်သွယ်ရန်အချက်အလက်နှင့် တာဝန်များကို စုစည်းထားပါသည်။'
                  : 'Keep track of your sales agents, roles, phone contacts, and active status.'}
              </p>
            </div>
            {canManageRoster && (
              <button
                type="button"
                onClick={openAddMember}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>{lang === 'my' ? 'အဖွဲ့သားထည့်ရန်' : 'Add Member'}</span>
              </button>
            )}
          </div>

          {teamMembers.length === 0 ? (
            <div className="px-6 py-10 text-center space-y-2">
              <Users className="w-7 h-7 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-slate-800">
                {lang === 'my' ? 'အဖွဲ့သားစာရင်း မရှိသေးပါ' : 'No team members added yet'}
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                {lang === 'my'
                  ? 'အကျိုးဆောင် (Agent) နှင့် Admin အဖွဲ့သားများကို ထည့်သွင်းပြီး အဖွဲ့လိုက် စီမံနိုင်ပါသည်။'
                  : 'Add agents and admins to organize your real estate team.'}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {teamMembers.map((m) => (
                <li
                  key={m.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-slate-900">{m.name}</p>
                      <span
                        className={`text-xs font-semibold ${
                          m.role === 'admin' ? 'text-emerald-700' : 'text-slate-600'
                        }`}
                      >
                        {TEAM_ROLE_LABELS[m.role][lang]}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span
                        className={`text-xs ${
                          m.status === 'active' ? 'text-emerald-700' : 'text-slate-400'
                        }`}
                      >
                        {TEAM_STATUS_LABELS[m.status][lang]}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 flex items-center flex-wrap gap-x-2 gap-y-0.5">
                      {m.phone && <span className="font-mono tabular-nums">{m.phone}</span>}
                      {m.email && (
                        <>
                          {m.phone && <span className="text-slate-300">·</span>}
                          <span>{m.email}</span>
                        </>
                      )}
                    </p>
                    {m.notes && <p className="text-xs text-slate-500">{m.notes}</p>}
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    {m.phone && (
                      <a
                        href={`tel:${m.phone.replace(/[^0-9+]/g, '')}`}
                        className="min-h-[38px] px-3 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium inline-flex items-center gap-1.5"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>{t.callNow}</span>
                      </a>
                    )}
                    {canManageRoster && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            void onToggleMember(
                              m.id,
                              m.status === 'active' ? 'inactive' : 'active',
                              m.role
                            )
                          }
                          className="min-h-[38px] px-3 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium cursor-pointer"
                        >
                          {m.status === 'active'
                            ? lang === 'my'
                              ? 'ခေတ္တရပ်'
                              : 'Deactivate'
                            : lang === 'my'
                            ? 'ပြန်ဖွင့်'
                            : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditMember(m)}
                          className="min-h-[38px] px-3 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium cursor-pointer"
                        >
                          {t.edit}
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteMember(m.id)}
                          className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                          aria-label={t.delete}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Add / Edit Team Member Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs sm:p-4">
          <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingMember
                  ? t.edit
                  : lang === 'my'
                  ? 'အဖွဲ့သားအသစ် ထည့်ရန်'
                  : 'Add Team Member'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label={t.close}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitMember} className="p-6 space-y-4 overflow-y-auto">
              {formError && (
                <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">
                    {lang === 'my' ? 'အမည် *' : 'Full Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.DISPLAY_NAME_MAX}
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">{t.fieldPhone}</label>
                  <input
                    type="tel"
                    maxLength={FIELD_LIMITS.PHONE_MAX}
                    value={form.phone}
                    onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                    placeholder="09-xxxxxxxxx"
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">{t.fieldEmail}</label>
                  <input
                    type="email"
                    maxLength={FIELD_LIMITS.EMAIL_MAX}
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    placeholder="agent@example.com"
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">
                    {lang === 'my' ? 'တာဝန် (Role)' : 'Role'}
                  </label>
                  <select
                    value={form.role}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, role: e.target.value as TeamRole }))
                    }
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
                  >
                    {TEAM_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {TEAM_ROLE_LABELS[r][lang]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">{t.fieldStatus}</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, status: e.target.value as TeamMemberStatus }))
                    }
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
                  >
                    {TEAM_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {TEAM_STATUS_LABELS[st][lang]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">
                    {lang === 'my' ? 'Account UID (optional)' : 'Linked Account UID (optional)'}
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.ID_MAX}
                    value={form.linkedUid}
                    onChange={(e) => setForm((f) => ({ ...f, linkedUid: e.target.value }))}
                    placeholder="Firebase UID"
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">{t.fieldNotes}</label>
                <textarea
                  rows={2}
                  maxLength={FIELD_LIMITS.TEAM_NOTES_MAX}
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                  placeholder={
                    lang === 'my'
                      ? 'ဥပမာ - ဗဟန်း/ရန်ကင်း ကွန်ဒို အရောင်းတာဝန်ခံ'
                      : 'e.g., Bahan & Yankin condo specialist'
                  }
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 resize-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-5 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                  <span>{saving ? '...' : t.save}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
