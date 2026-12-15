import React, { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Copy,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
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
  AdminRecord,
  AgentProfileRecord,
  Customer,
  Followup,
  Language,
  Property,
  TeamMember,
  TeamMemberInput,
  TeamMemberStatus,
  TeamRole,
} from '../types/crm';

interface TeamAdminViewProps {
  lang: Language;
  user: User | null;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  adminViewScope: 'all' | 'mine';
  onChangeScope: (scope: 'all' | 'mine') => void;
  teamMembers: TeamMember[];
  admins: AdminRecord[];
  agentProfiles: AgentProfileRecord[];
  customers: Customer[];
  properties: Property[];
  followups: Followup[];
  onCreateMember: (data: TeamMemberInput) => Promise<TeamMember>;
  onUpdateMember: (id: string, data: TeamMemberInput) => Promise<void>;
  onToggleMember: (id: string, status: TeamMemberStatus, role: TeamRole) => Promise<void>;
  onDeleteMember: (id: string) => Promise<void>;
  onGrantAdmin: (uid: string, displayName: string, email: string) => Promise<void>;
  onRevokeAdmin: (uid: string) => Promise<void>;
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
  isAdmin,
  isSuperAdmin,
  adminViewScope,
  onChangeScope,
  teamMembers,
  admins,
  agentProfiles,
  customers,
  properties,
  followups,
  onCreateMember,
  onUpdateMember,
  onToggleMember,
  onDeleteMember,
  onGrantAdmin,
  onRevokeAdmin,
}) => {
  const t = COPY[lang];
  const [formOpen, setFormOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [form, setForm] = useState<TeamMemberInput>(emptyMemberForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [manualUid, setManualUid] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualEmail, setManualEmail] = useState('');
  const [adminActionError, setAdminActionError] = useState<string | null>(null);
  const [copiedUid, setCopiedUid] = useState(false);

  const adminUidSet = useMemo(() => new Set(admins.map((a) => a.userId)), [admins]);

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

  const handleGrantManualAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminActionError(null);
    const cleanUid = manualUid.trim();
    if (!isValidSafeId(cleanUid)) {
      setAdminActionError(
        lang === 'my'
          ? 'မှန်ကန်သော Firebase User UID ထည့်သွင်းပါ။'
          : 'Please enter a valid Firebase User UID.'
      );
      return;
    }
    await onGrantAdmin(cleanUid, manualName.trim() || 'Admin', manualEmail.trim());
    setManualUid('');
    setManualName('');
    setManualEmail('');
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

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Active Role & Scope Banner */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                isAdmin
                  ? 'bg-emerald-700 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              {isAdmin ? <ShieldCheck className="w-5 h-5" /> : <Users className="w-5 h-5" />}
            </div>
            <div className="space-y-1 min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {user
                  ? isSuperAdmin
                    ? lang === 'my'
                      ? 'Super Admin (လုပ်ငန်းပိုင်ရှင်)'
                      : 'Super Admin'
                    : isAdmin
                    ? lang === 'my'
                      ? 'Admin (စီမံခန့်ခွဲသူ)'
                      : 'Admin'
                    : lang === 'my'
                    ? 'အကျိုးဆောင် (Agent)'
                    : 'Agent'
                  : lang === 'my'
                  ? 'Offline စက်တွင်း မုဒ်'
                  : 'Local Offline Workspace'}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {user ? (
                  isAdmin ? (
                    lang === 'my'
                      ? 'အဖွဲ့သားအားလုံး၏ ဖောက်သည်၊ အိမ်ခြံမြေနှင့် Follow-up များကို ကြည့်ရှုစီမံနိုင်ပြီး Admin ခွင့်ပြုချက်များ ပေးအပ်နိုင်ပါသည်။'
                      : 'You can oversee all team leads, properties, and follow-ups, and manage team roster & admin permissions.'
                  ) : (
                    lang === 'my'
                      ? 'သင့်ကိုယ်ပိုင် ဖောက်သည်၊ Follow-up နှင့် အိမ်ခြံမြေစာရင်းများကို လုံခြုံစွာ စီမံနိုင်ပါသည်။'
                      : 'Your personal clients, follow-ups, and property listings are synced securely to your account.'
                  )
                ) : lang === 'my' ? (
                  'အဖွဲ့သားစာရင်းကို စက်ထဲတွင် မှတ်တမ်းတင်နိုင်ပြီး Cloud Sync အတွက် Offline & Sync မှ Google ဖြင့် ဝင်နိုင်ပါသည်။'
                ) : (
                  'Manage your team roster locally, or sign in with Google in Offline & Sync to enable Cloud Sync.'
                )}
              </p>
            </div>
          </div>

          {user && isAdmin && (
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl shrink-0 self-start">
              <button
                type="button"
                onClick={() => onChangeScope('all')}
                className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  adminViewScope === 'all'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {lang === 'my' ? 'အဖွဲ့အားလုံး ဒေတာ' : 'All Team Data'}
              </button>
              <button
                type="button"
                onClick={() => onChangeScope('mine')}
                className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  adminViewScope === 'mine'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {lang === 'my' ? 'ကျွန်ုပ်၏ ဒေတာသာ' : 'My Records Only'}
              </button>
            </div>
          )}
        </div>

        {/* User UID display for optional Admin assignment */}
        {user && (
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="min-w-0">
              <span className="text-slate-500 dark:text-slate-400">
                {lang === 'my' ? 'သင့်အကောင့် UID: ' : 'Your Account UID: '}
              </span>
              <span className="font-mono text-slate-800 dark:text-slate-200 break-all">{user.uid}</span>
              {user.email && (
                <span className="text-slate-400 dark:text-slate-500 ml-2">({user.email})</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => void copyMyUid()}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium shrink-0 cursor-pointer"
            >
              {copiedUid ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                  <span className="text-emerald-700 dark:text-emerald-400">{t.aboutCopied}</span>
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
      </section>

      {/* Admin-Only: Signed-In Agents & Admin Permissions */}
      {user && isAdmin && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {lang === 'my'
                  ? 'ဝင်ရောက်ထားသော အကျိုးဆောင်များနှင့် Admin ခွင့်ပြုချက်'
                  : 'Signed-In Agents & Admin Access'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {lang === 'my'
                  ? 'Google ဖြင့် ဝင်ထားသော အကောင့်များကို Admin ခွင့်ပြုခြင်း သို့မဟုတ် ပြန်ရုပ်သိမ်းခြင်း ပြုလုပ်နိုင်ပါသည်။'
                  : 'Grant or revoke Admin permissions for signed-in Google accounts.'}
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
              {agentProfiles.length} {lang === 'my' ? 'ဦး' : 'users'}
            </span>
          </div>

          {agentProfiles.length > 0 && (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {agentProfiles.map((prof) => {
                const isSelf = prof.uid === user.uid;
                const profIsAdmin = adminUidSet.has(prof.uid) || (isSelf && isSuperAdmin);
                const stats = agentStatsMap.get(prof.uid) ?? {
                  customers: 0,
                  properties: 0,
                  followups: 0,
                };

                return (
                  <li
                    key={prof.uid}
                    className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {prof.displayName}
                        </p>
                        <span
                          className={`text-xs font-semibold ${
                            profIsAdmin
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {profIsAdmin
                            ? lang === 'my'
                              ? 'Admin'
                              : 'Admin'
                            : lang === 'my'
                            ? 'အကျိုးဆောင်'
                            : 'Agent'}
                        </span>
                      </div>
                      <p className="text-xs font-mono text-slate-400 dark:text-slate-500 truncate">
                        {prof.uid}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {t.navCustomers}: {stats.customers} · {t.navProperties}: {stats.properties}{' '}
                        · {t.navFollowups}: {stats.followups}
                      </p>
                    </div>

                    {!isSelf && (
                      <div className="shrink-0">
                        {adminUidSet.has(prof.uid) ? (
                          <button
                            type="button"
                            onClick={() => void onRevokeAdmin(prof.uid)}
                            className="min-h-[38px] px-3.5 rounded-xl border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-xs font-medium cursor-pointer"
                          >
                            {lang === 'my' ? 'Admin ဖြုတ်ရန်' : 'Revoke Admin'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void onGrantAdmin(prof.uid, prof.displayName, '')}
                            className="min-h-[38px] px-3.5 rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/80 text-xs font-medium cursor-pointer"
                          >
                            {lang === 'my' ? 'Admin ခွင့်ပြုရန်' : 'Make Admin'}
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {/* Manual Grant Admin by UID */}
          <form
            onSubmit={handleGrantManualAdmin}
            className="px-6 py-4 bg-slate-50/70 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 space-y-3"
          >
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              {lang === 'my'
                ? 'UID ဖြင့် Admin ခွင့်ပြုချက် တိုက်ရိုက်ထည့်ရန်'
                : 'Grant Admin Access by User UID'}
            </p>
            {adminActionError && (
              <p className="text-xs text-rose-700 dark:text-rose-400 font-medium">
                {adminActionError}
              </p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={manualUid}
                onChange={(e) => setManualUid(e.target.value)}
                placeholder="Firebase User UID *"
                className="min-h-[42px] px-3 text-xs font-mono bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
              />
              <input
                type="text"
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder={lang === 'my' ? 'အမည်' : 'Display Name'}
                className="min-h-[42px] px-3 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
              />
              <div className="flex items-center gap-2">
                <input
                  type="email"
                  value={manualEmail}
                  onChange={(e) => setManualEmail(e.target.value)}
                  placeholder="Email (optional)"
                  className="min-w-0 flex-1 min-h-[42px] px-3 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
                />
                <button
                  type="submit"
                  className="min-h-[42px] px-3.5 rounded-xl bg-slate-900 dark:bg-emerald-700 text-white text-xs font-medium hover:bg-slate-800 dark:hover:bg-emerald-600 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {lang === 'my' ? 'ခွင့်ပြုမည်' : 'Grant'}
                </button>
              </div>
            </div>

            {admins.length > 0 && (
              <div className="pt-2 space-y-1.5">
                <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-400">
                  {lang === 'my' ? 'Admin အကောင့်များ' : 'Active Admins'}
                </p>
                <div className="divide-y divide-slate-200/70 dark:divide-slate-800 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl">
                  {admins.map((adm) => (
                    <div
                      key={adm.userId}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {adm.displayName}
                        </span>
                        {adm.email && (
                          <span className="text-slate-500 dark:text-slate-400 ml-2">
                            {adm.email}
                          </span>
                        )}
                        <p className="font-mono text-[11px] text-slate-400 dark:text-slate-500 truncate">
                          {adm.userId}
                        </p>
                      </div>
                      {adm.userId !== user.uid && (
                        <button
                          type="button"
                          onClick={() => void onRevokeAdmin(adm.userId)}
                          className="text-xs text-rose-700 dark:text-rose-400 hover:underline shrink-0 cursor-pointer"
                        >
                          {lang === 'my' ? 'ဖြုတ်ရန်' : 'Remove'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </form>
        </section>
      )}

      {/* Agency Team Roster */}
      {canManageRoster && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {lang === 'my' ? 'အဖွဲ့သား / အကျိုးဆောင် စာရင်း' : 'Agency Team Roster'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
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
              <Users className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                {lang === 'my' ? 'အဖွဲ့သားစာရင်း မရှိသေးပါ' : 'No team members added yet'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                {lang === 'my'
                  ? 'အကျိုးဆောင် (Agent) နှင့် Admin အဖွဲ့သားများကို ထည့်သွင်းပြီး အဖွဲ့လိုက် စီမံနိုင်ပါသည်။'
                  : 'Add agents and admins to organize your real estate team.'}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {teamMembers.map((m) => (
                <li
                  key={m.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {m.name}
                      </p>
                      <span
                        className={`text-xs font-semibold ${
                          m.role === 'admin'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {TEAM_ROLE_LABELS[m.role][lang]}
                      </span>
                      <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <span
                        className={`text-xs ${
                          m.status === 'active'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {TEAM_STATUS_LABELS[m.status][lang]}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center flex-wrap gap-x-2 gap-y-0.5">
                      {m.phone && <span className="font-mono tabular-nums">{m.phone}</span>}
                      {m.email && (
                        <>
                          {m.phone && <span className="text-slate-300 dark:text-slate-600">·</span>}
                          <span>{m.email}</span>
                        </>
                      )}
                    </p>
                    {m.notes && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">{m.notes}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    {m.phone && (
                      <a
                        href={`tel:${m.phone.replace(/[^0-9+]/g, '')}`}
                        className="min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium inline-flex items-center gap-1.5"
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
                          className="min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer"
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
                          className="min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer"
                        >
                          {t.edit}
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteMember(m.id)}
                          className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-slate-400 dark:text-slate-500 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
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
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 dark:bg-slate-950/75 backdrop-blur-xs sm:p-4">
          <div className="w-full sm:max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingMember
                  ? t.edit
                  : lang === 'my'
                  ? 'အဖွဲ့သားအသစ် ထည့်ရန်'
                  : 'Add Team Member'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label={t.close}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitMember} className="p-6 space-y-4 overflow-y-auto">
              {formError && (
                <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                    {lang === 'my' ? 'အမည် *' : 'Full Name *'}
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
                    {t.fieldPhone}
                  </label>
                  <input
                    type="tel"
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
                    {t.fieldEmail}
                  </label>
                  <input
                    type="email"
                    maxLength={FIELD_LIMITS.EMAIL_MAX}
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    placeholder="agent@example.com"
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                    {lang === 'my' ? 'တာဝန် (Role)' : 'Role'}
                  </label>
                  <select
                    value={form.role}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, role: e.target.value as TeamRole }))
                    }
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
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
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                    {t.fieldStatus}
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, status: e.target.value as TeamMemberStatus }))
                    }
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
                  >
                    {TEAM_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {TEAM_STATUS_LABELS[st][lang]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                    {lang === 'my' ? 'Account UID (optional)' : 'Linked Account UID (optional)'}
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.ID_MAX}
                    value={form.linkedUid}
                    onChange={(e) => setForm((f) => ({ ...f, linkedUid: e.target.value }))}
                    placeholder="Firebase UID"
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  {t.fieldNotes}
                </label>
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
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500 resize-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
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
