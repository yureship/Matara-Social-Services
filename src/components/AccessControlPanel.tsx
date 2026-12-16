import React, { useState } from 'react';
import { EyeOff, KeyRound, Shield, ShieldAlert, Trash2, UserCheck, UserPlus } from 'lucide-react';
import {
  AppLanguage,
  AuditLogEntry,
  StaffMember,
  StaffRole,
  StaffStatus,
  SuperAdminRecord,
} from '../types';
import { BOOTSTRAP_SUPER_ADMIN_EMAIL } from '../utils/sriLankaUtils';
import { ConfirmDialog } from './ConfirmDialog';

interface AccessControlPanelProps {
  currentUserUid: string;
  isSuperAdmin: boolean;
  staffMembers: StaffMember[];
  superAdmins: SuperAdminRecord[];
  auditLogs: AuditLogEntry[];
  lang: AppLanguage;
  onUpdateStaff: (
    uid: string,
    updates: Partial<
      Pick<
        StaffMember,
        | 'designation'
        | 'role'
        | 'status'
        | 'canCreateBeneficiary'
        | 'canEditBeneficiary'
        | 'canDeleteBeneficiary'
        | 'canManageWelfare'
        | 'canSyncSheets'
        | 'canExportData'
      >
    >
  ) => Promise<void>;
  onDeleteStaff: (staff: StaffMember) => Promise<void>;
  onAddSuperAdmin: (uid: string, email: string, displayName: string) => Promise<void>;
  onRemoveSuperAdmin: (record: SuperAdminRecord) => Promise<void>;
}

export const AccessControlPanel: React.FC<AccessControlPanelProps> = ({
  currentUserUid,
  isSuperAdmin,
  staffMembers,
  superAdmins,
  auditLogs,
  lang,
  onUpdateStaff,
  onDeleteStaff,
  onAddSuperAdmin,
  onRemoveSuperAdmin,
}) => {
  const [subView, setSubView] = useState<'officers' | 'audit' | 'vault'>('officers');
  const [saUid, setSaUid] = useState('');
  const [saEmail, setSaEmail] = useState('');
  const [saName, setSaName] = useState('');
  const [saNotice, setSaNotice] = useState<string | null>(null);
  const [confirmDeleteStaff, setConfirmDeleteStaff] = useState<StaffMember | null>(null);
  const [confirmRemoveSa, setConfirmRemoveSa] = useState<SuperAdminRecord | null>(null);

  const togglePerm = async (
    staff: StaffMember,
    key:
      | 'canCreateBeneficiary'
      | 'canEditBeneficiary'
      | 'canDeleteBeneficiary'
      | 'canManageWelfare'
      | 'canSyncSheets'
      | 'canExportData'
  ) => {
    await onUpdateStaff(staff.uid, { [key]: !staff[key] });
  };

  const handleAddSuperAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saUid.trim() || !saEmail.trim() || !saName.trim()) {
      setSaNotice('UID, Email, and Display Name are all required.');
      return;
    }
    setSaNotice(null);
    try {
      await onAddSuperAdmin(saUid.trim(), saEmail.trim(), saName.trim());
      setSaUid('');
      setSaEmail('');
      setSaName('');
    } catch (err) {
      setSaNotice(err instanceof Error ? err.message : 'Failed to add Super Admin.');
    }
  };

  // System Admins only see staff-tier logs; Super Admins can see everything or inspect vault
  const visibleLogs = isSuperAdmin
    ? auditLogs
    : auditLogs.filter((l) => l.actorTier === 'staff');

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="glass-surface rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 p-1 rounded-xl bg-emerald-950/6">
          <button
            type="button"
            onClick={() => setSubView('officers')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              subView === 'officers'
                ? 'bg-emerald-900 text-white'
                : 'text-emerald-900/75 hover:text-emerald-950'
            }`}
          >
            {lang === 'si' ? 'නිලධාරී ප්‍රවේශ පාලනය' : 'Officer & Admin Permissions'}
          </button>
          <button
            type="button"
            onClick={() => setSubView('audit')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              subView === 'audit'
                ? 'bg-emerald-900 text-white'
                : 'text-emerald-900/75 hover:text-emerald-950'
            }`}
          >
            {lang === 'si' ? 'ක්‍රියාකාරකම් වාර්තා (Audit Log)' : 'Security Audit Trail'}
          </button>
          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => setSubView('vault')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                subView === 'vault'
                  ? 'bg-emerald-950 text-amber-300'
                  : 'text-emerald-950/80 hover:text-emerald-950'
              }`}
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span>{lang === 'si' ? 'රහස්‍ය Super Admin පාලනය' : 'Hidden Super Admin Vault'}</span>
            </button>
          )}
        </div>

        <p className="text-xs text-emerald-900/70">
          {lang === 'si'
            ? `ලියාපදිංචි නිලධාරීන්: ${staffMembers.length}`
            : `Registered Staff: ${staffMembers.length}`}
        </p>
      </div>

      {subView === 'officers' && (
        <div className="glass-surface rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-emerald-900/10">
            <h3 className="text-base font-bold text-emerald-950">
              {lang === 'si'
                ? 'එක් එක් නිලධාරියා අනුව ප්‍රවේශ අවසර (Per-Officer RBAC)'
                : 'Officer-Level Access & Role Permissions'}
            </h3>
            <p className="text-xs text-emerald-900/65 mt-0.5">
              {lang === 'si'
                ? 'නව නිලධාරීන් අනුමත කිරීම, තනතුරු සැකසීම සහ එක් එක් කාර්යය සඳහා අවසර ලබාදීම.'
                : 'Approve new officer sign-ins, assign System Admin roles, and toggle granular permissions per officer.'}
            </p>
          </div>

          {staffMembers.length === 0 ? (
            <div className="p-10 text-center text-xs text-emerald-900/65">
              {lang === 'si'
                ? 'තවමත් නිලධාරීන් ලියාපදිංචි වී නොමැත. වෙනත් නිලධාරියෙකු Google මගින් පිවිසි පසු මෙහි දිස්වේ.'
                : 'No officers have signed in yet. New officers appear here automatically when they sign in with Google.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-emerald-950/[0.04] text-emerald-950 border-b border-emerald-900/10">
                    <th className="py-3 px-4 font-semibold">නිලධාරියා (Officer)</th>
                    <th className="py-3 px-3 font-semibold">තනතුර (Designation)</th>
                    <th className="py-3 px-3 font-semibold">භූමිකාව (Role)</th>
                    <th className="py-3 px-3 font-semibold">තත්ත්වය</th>
                    <th className="py-3 px-2 font-semibold text-center">Add</th>
                    <th className="py-3 px-2 font-semibold text-center">Edit</th>
                    <th className="py-3 px-2 font-semibold text-center">Delete</th>
                    <th className="py-3 px-2 font-semibold text-center">Welfare</th>
                    <th className="py-3 px-2 font-semibold text-center">Sheets</th>
                    <th className="py-3 px-2 font-semibold text-center">Export</th>
                    <th className="py-3 px-3 font-semibold text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-900/8">
                  {staffMembers.map((staff) => (
                    <tr key={staff.uid} className="hover:bg-emerald-50/70">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-emerald-950">{staff.displayName}</p>
                        <p className="text-[11px] text-emerald-900/65">{staff.email}</p>
                      </td>
                      <td className="py-3 px-3">
                        <input
                          type="text"
                          defaultValue={staff.designation}
                          onBlur={(e) => {
                            if (e.target.value !== staff.designation) {
                              onUpdateStaff(staff.uid, { designation: e.target.value });
                            }
                          }}
                          className="w-40 px-2 py-1 rounded-lg bg-white/80 border border-emerald-900/15 text-xs"
                        />
                      </td>
                      <td className="py-3 px-3">
                        <select
                          value={staff.role}
                          onChange={(e) =>
                            onUpdateStaff(staff.uid, { role: e.target.value as StaffRole })
                          }
                          className="px-2 py-1 rounded-lg bg-white border border-emerald-900/15 text-xs font-semibold"
                        >
                          <option value="officer">Officer</option>
                          <option value="system_admin">System Admin</option>
                        </select>
                      </td>
                      <td className="py-3 px-3">
                        <select
                          value={staff.status}
                          onChange={(e) =>
                            onUpdateStaff(staff.uid, { status: e.target.value as StaffStatus })
                          }
                          className={`px-2 py-1 rounded-lg border text-xs font-semibold ${
                            staff.status === 'active'
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                              : staff.status === 'pending'
                              ? 'bg-amber-50 border-amber-300 text-amber-900'
                              : 'bg-rose-50 border-rose-300 text-rose-900'
                          }`}
                        >
                          <option value="pending">Pending</option>
                          <option value="active">Active</option>
                          <option value="suspended">Suspended</option>
                        </select>
                      </td>
                      {(
                        [
                          'canCreateBeneficiary',
                          'canEditBeneficiary',
                          'canDeleteBeneficiary',
                          'canManageWelfare',
                          'canSyncSheets',
                          'canExportData',
                        ] as const
                      ).map((permKey) => (
                        <td key={permKey} className="py-3 px-2 text-center">
                          <input
                            type="checkbox"
                            checked={Boolean(staff[permKey])}
                            onChange={() => togglePerm(staff, permKey)}
                            className="w-4 h-4 accent-emerald-800 cursor-pointer"
                          />
                        </td>
                      ))}
                      <td className="py-3 px-3 text-right">
                        {staff.uid !== currentUserUid && (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteStaff(staff)}
                            className="p-1.5 rounded-lg text-rose-700 hover:bg-rose-100"
                            title="Remove staff record"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {subView === 'audit' && (
        <div className="glass-surface rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-emerald-900/10 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-emerald-950">
                {lang === 'si' ? 'පද්ධති ක්‍රියාකාරකම් ලොගය' : 'Tamper-Evident Audit Trail'}
              </h3>
              <p className="text-xs text-emerald-900/65">
                {isSuperAdmin
                  ? 'Full visibility (Staff + Super Admin actions).'
                  : 'Shows all Officer and System Admin activity.'}
              </p>
            </div>
            <Shield className="w-5 h-5 text-emerald-800" />
          </div>
          {visibleLogs.length === 0 ? (
            <div className="p-10 text-center text-xs text-emerald-900/65">
              No audit log entries recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-emerald-900/8">
              {visibleLogs.map((log) => (
                <div
                  key={log.id}
                  className="px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <p className="font-semibold text-emerald-950">
                      {log.action} · <span className="text-emerald-800">{log.targetType}</span>
                    </p>
                    <p className="text-emerald-900/75">{log.details}</p>
                  </div>
                  <div className="text-left sm:text-right text-[11px] text-emerald-900/70 shrink-0">
                    <p className="font-semibold text-emerald-950">{log.actorName}</p>
                    <p className="font-mono-tabular">
                      {log.actorRole} · {log.actorEmail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subView === 'vault' && isSuperAdmin && (
        <div className="space-y-6">
          <section className="glass-royal rounded-2xl p-6 text-white space-y-4">
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-6 h-6 text-amber-300 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-base font-bold">
                  {lang === 'si'
                    ? 'System Admin හට නොපෙනෙන Super Admin පාලන මැදිරිය'
                    : 'Invisible Super Admin Governance Vault'}
                </h3>
                <p className="text-xs text-emerald-100/85 mt-1 leading-relaxed">
                  {lang === 'si'
                    ? 'මෙම කොටස සහ මෙහි ලියාපදිංචි Super Admin ගිණුම් System Admin හට කිසිසේත් නොපෙනේ. Firestore Security Rules මගින් /super_admins සහ Super Admin Audit Logs සම්පූර්ණයෙන්ම ආවරණය කර ඇත.'
                    : 'Accounts listed here are stored in an isolated Firestore collection (/super_admins) completely inaccessible to System Admins and Officers. Even System Admin queries on audit logs automatically exclude Super Admin activity.'}
                </p>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-5 glass-surface rounded-2xl p-6 space-y-4">
              <h4 className="text-sm font-bold text-emerald-950 flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-emerald-800" />
                <span>
                  {lang === 'si' ? 'නව Super Admin එක් කරන්න' : 'Designate Hidden Super Admin'}
                </span>
              </h4>
              {saNotice && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800">
                  {saNotice}
                </div>
              )}
              <form onSubmit={handleAddSuperAdminSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-emerald-950 mb-1">
                    Firebase User UID *
                  </label>
                  <input
                    type="text"
                    required
                    value={saUid}
                    onChange={(e) => setSaUid(e.target.value)}
                    placeholder="e.g. from staff record or Firebase Auth"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-emerald-900/15 text-xs font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-emerald-950 mb-1">
                    Google Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={saEmail}
                    onChange={(e) => setSaEmail(e.target.value)}
                    placeholder="superadmin@example.com"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-emerald-900/15 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-emerald-950 mb-1">
                    Display Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={saName}
                    onChange={(e) => setSaName(e.target.value)}
                    placeholder="Divisional Secretary / Chief Oversight"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-emerald-900/15 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-emerald-950 text-amber-200 text-xs font-semibold hover:bg-emerald-900 transition-colors"
                >
                  Add to Hidden Super Admin Vault
                </button>
              </form>
            </section>

            <section className="lg:col-span-7 glass-surface rounded-2xl p-6 space-y-4">
              <h4 className="text-sm font-bold text-emerald-950 flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-emerald-800" />
                <span>Active Hidden Super Admins</span>
              </h4>
              <div className="divide-y divide-emerald-900/10 border border-emerald-900/10 rounded-xl bg-white/75">
                <div className="px-4 py-3 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold text-emerald-950">Primary Root Super Admin</p>
                    <p className="text-emerald-900/70 font-mono-tabular">
                      {BOOTSTRAP_SUPER_ADMIN_EMAIL}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-emerald-800 font-semibold">
                    <UserCheck className="w-4 h-4" />
                    Bootstrap Protected
                  </span>
                </div>
                {superAdmins.map((sa) => (
                  <div
                    key={sa.uid}
                    className="px-4 py-3 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-bold text-emerald-950">{sa.displayName}</p>
                      <p className="text-emerald-900/70 font-mono-tabular">
                        {sa.email} · {sa.uid}
                      </p>
                    </div>
                    {sa.uid !== currentUserUid && (
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveSa(sa)}
                        className="p-1.5 rounded-lg text-rose-700 hover:bg-rose-100"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDeleteStaff)}
        title="Remove Staff Profile?"
        description={
          confirmDeleteStaff
            ? `Remove ${confirmDeleteStaff.displayName} (${confirmDeleteStaff.email}) from the Social Services staff roster?`
            : ''
        }
        confirmLabel="Remove Staff"
        variant="danger"
        onCancel={() => setConfirmDeleteStaff(null)}
        onConfirm={async () => {
          if (confirmDeleteStaff) {
            await onDeleteStaff(confirmDeleteStaff);
            setConfirmDeleteStaff(null);
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmRemoveSa)}
        title="Revoke Hidden Super Admin?"
        description={
          confirmRemoveSa
            ? `Revoke Super Admin access for ${confirmRemoveSa.displayName} (${confirmRemoveSa.email})?`
            : ''
        }
        confirmLabel="Revoke Access"
        variant="danger"
        onCancel={() => setConfirmRemoveSa(null)}
        onConfirm={async () => {
          if (confirmRemoveSa) {
            await onRemoveSuperAdmin(confirmRemoveSa);
            setConfirmRemoveSa(null);
          }
        }}
      />
    </div>
  );
};
