import React, { useState } from 'react';
import {
  Camera,
  Check,
  EyeOff,
  KeyRound,
  Mail,
  Shield,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  AppLanguage,
  AuditLogEntry,
  SectionId,
  StaffMember,
  StaffRole,
  StaffStatus,
  SuperAdminRecord,
} from '../types';
import {
  ALL_SECTION_IDS,
  BOOTSTRAP_SUPER_ADMIN_EMAIL,
  SERVICE_SECTIONS_12,
  STAFF_ROLE_LABELS,
} from '../utils/sriLankaUtils';
import { t } from '../utils/i18n';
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
        | 'displayName'
        | 'designation'
        | 'photoURL'
        | 'role'
        | 'assignedSections'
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
  onProvisionOfficer: (params: {
    email: string;
    tempPassword: string;
    displayName: string;
    designation: string;
    photoURL?: string;
    role: StaffRole;
    assignedSections: SectionId[];
  }) => Promise<void>;
  onSendPasswordReset: (staff: StaffMember) => Promise<void>;
  onDeleteStaff: (staff: StaffMember) => Promise<void>;
  onAddSuperAdmin: (uid: string, email: string, displayName: string) => Promise<void>;
  onRemoveSuperAdmin: (record: SuperAdminRecord) => Promise<void>;
}

const ASSIGNABLE_ROLES: StaffRole[] = [
  'subject_officer',
  'section_head',
  'divisional_secretary',
  'assistant_ds',
  'system_admin',
];

export const AccessControlPanel: React.FC<AccessControlPanelProps> = ({
  currentUserUid,
  isSuperAdmin,
  staffMembers,
  superAdmins,
  auditLogs,
  lang,
  onUpdateStaff,
  onProvisionOfficer,
  onSendPasswordReset,
  onDeleteStaff,
  onAddSuperAdmin,
  onRemoveSuperAdmin,
}) => {
  const [subView, setSubView] = useState<'officers' | 'provision' | 'audit' | 'vault'>('officers');
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  // Photo URL inline modal
  const [photoModalStaff, setPhotoModalStaff] = useState<StaffMember | null>(null);
  const [photoInput, setPhotoInput] = useState('');

  // Provision Officer Form
  const [provName, setProvName] = useState('');
  const [provEmail, setProvEmail] = useState('');
  const [provPassword, setProvPassword] = useState('');
  const [provDesignation, setProvDesignation] = useState('සමාජ සේවා නිලධාරී (Social Services Officer)');
  const [provPhoto, setProvPhoto] = useState('');
  const [provRole, setProvRole] = useState<StaffRole>('subject_officer');
  const [provSections, setProvSections] = useState<SectionId[]>(['01', '02']);
  const [provBusy, setProvBusy] = useState(false);

  // Super Admin Vault Form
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

  const handleToggleSectionForStaff = async (staff: StaffMember, sectionId: SectionId) => {
    const current = Array.isArray(staff.assignedSections) ? staff.assignedSections : [];
    const exists = current.includes(sectionId);
    const next = exists ? current.filter((s) => s !== sectionId) : [...current, sectionId];
    await onUpdateStaff(staff.uid, { assignedSections: next.sort() });
  };

  const handleRoleChange = async (staff: StaffMember, newRole: StaffRole) => {
    const isExec =
      newRole === 'system_admin' ||
      newRole === 'divisional_secretary' ||
      newRole === 'assistant_ds';
    const isOfficerOrHead = newRole === 'subject_officer' || newRole === 'section_head';

    await onUpdateStaff(staff.uid, {
      role: newRole,
      assignedSections: isExec
        ? ALL_SECTION_IDS
        : Array.isArray(staff.assignedSections) && staff.assignedSections.length > 0
        ? staff.assignedSections
        : ['01'],
      ...(isOfficerOrHead
        ? {
            canCreateBeneficiary: true,
            canEditBeneficiary: true,
            canDeleteBeneficiary: true,
            canManageWelfare: true,
            canExportData: true,
          }
        : {}),
    });
  };

  const handleResetPassword = async (staff: StaffMember) => {
    setBusyUid(staff.uid);
    setNotice(null);
    try {
      await onSendPasswordReset(staff);
      setNotice({
        type: 'ok',
        text: t(
          lang,
          `${staff.email} වෙත මුරපදය වෙනස් කිරීමේ Email පණිවිඩය යවන ලදී.`,
          `Password reset email sent to ${staff.email}.`,
          `${staff.email} க்கு கடவுச்சொல் மீட்டமைப்பு மின்னஞ்சல் அனுப்பப்பட்டது.`
        ),
      });
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to send password reset email.',
      });
    } finally {
      setBusyUid(null);
    }
  };

  const handleProvisionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!provName.trim() || !provEmail.trim() || provPassword.length < 6) {
      setNotice({
        type: 'err',
        text: t(
          lang,
          'නම, Email සහ අවම වශයෙන් අක්ෂර 6ක මුරපදයක් ඇතුළත් කරන්න.',
          'Name, Email, and a password of at least 6 characters are required.',
          'பெயர், மின்னஞ்சல் மற்றும் குறைந்தது 6 எழுத்து கடவுச்சொல் தேவை.'
        ),
      });
      return;
    }
    setProvBusy(true);
    setNotice(null);
    try {
      const isExec =
        provRole === 'system_admin' ||
        provRole === 'divisional_secretary' ||
        provRole === 'assistant_ds';
      await onProvisionOfficer({
        email: provEmail.trim(),
        tempPassword: provPassword,
        displayName: provName.trim(),
        designation: provDesignation.trim(),
        photoURL: provPhoto.trim(),
        role: provRole,
        assignedSections: isExec ? ALL_SECTION_IDS : provSections,
      });
      setNotice({
        type: 'ok',
        text: t(
          lang,
          `${provName.trim()} (${provEmail.trim()}) සාර්ථකව සක්‍රිය කර තහවුරු කිරීමේ Email යවන ලදී.`,
          `Created active officer account for ${provName.trim()} (${provEmail.trim()}) and sent verification email.`,
          `${provName.trim()} (${provEmail.trim()}) கணக்கு உருவாக்கப்பட்டு சரிபார்ப்பு மின்னஞ்சல் அனுப்பப்பட்டது.`
        ),
      });
      setProvName('');
      setProvEmail('');
      setProvPassword('');
      setProvPhoto('');
      setSubView('officers');
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to provision officer account.',
      });
    } finally {
      setProvBusy(false);
    }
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

  const visibleLogs = isSuperAdmin
    ? auditLogs
    : auditLogs.filter((l) => l.actorTier === 'staff');

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="glass-surface rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2 p-1 rounded-xl bg-emerald-950/6 dark:bg-emerald-900/40">
          <button
            type="button"
            onClick={() => setSubView('officers')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              subView === 'officers'
                ? 'bg-emerald-900 text-white dark:bg-emerald-600'
                : 'text-emerald-900/75 dark:text-emerald-200/80 hover:text-emerald-950 dark:hover:text-white'
            }`}
          >
            {t(lang, 'නිලධාරීන් සහ අංශ 12 අවසර', 'Officers & 12-Section Access', 'உத்தியோகத்தர்கள் & 12 பிரிவுகள்')}
          </button>
          <button
            type="button"
            onClick={() => setSubView('provision')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              subView === 'provision'
                ? 'bg-emerald-900 text-white dark:bg-emerald-600'
                : 'text-emerald-900/75 dark:text-emerald-200/80 hover:text-emerald-950 dark:hover:text-white'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>{t(lang, 'නව නිලධාරියෙකු එක් කරන්න', 'Add Officer / Password', 'புதிய உத்தியோகத்தர்')}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubView('audit')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              subView === 'audit'
                ? 'bg-emerald-900 text-white dark:bg-emerald-600'
                : 'text-emerald-900/75 dark:text-emerald-200/80 hover:text-emerald-950 dark:hover:text-white'
            }`}
          >
            {t(lang, 'ක්‍රියාකාරකම් ලොගය', 'Audit Log', 'தணிக்கை பதிவு')}
          </button>
          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => setSubView('vault')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                subView === 'vault'
                  ? 'bg-emerald-950 text-amber-300'
                  : 'text-emerald-950/80 dark:text-amber-300/80 hover:text-emerald-950'
              }`}
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span>{t(lang, 'රහස්‍ය Super Admin', 'Hidden Super Admin', 'மறைமுக நிர்வாகி')}</span>
            </button>
          )}
        </div>

        <p className="text-xs text-emerald-900/70 dark:text-emerald-200/75 font-mono-tabular">
          {t(lang, 'ලියාපදිංචි නිලධාරීන්:', 'Registered Staff:', 'பதிவு செய்யப்பட்டோர்:')}{' '}
          <strong>{staffMembers.length}</strong>
        </p>
      </div>

      {notice && (
        <div
          className={`rounded-2xl px-5 py-3 text-xs font-medium border ${
            notice.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-700 text-emerald-900 dark:text-emerald-100'
              : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      {subView === 'officers' && (
        <div className="space-y-4">
          <div className="glass-surface rounded-2xl px-6 py-4">
            <h3 className="text-base font-bold text-emerald-950 dark:text-emerald-50">
              {t(
                lang,
                'අංශ 12 අනුව නිලධාරී ප්‍රවේශය, තනතුරු හා මුරපද පාලනය',
                '12-Section Officer Assignment, Role & Password Management',
                '12 பிரிவுகள் உத்தியோகத்தர் ஒதுக்கீடு & கடவுச்சொல் மேலாண்மை'
              )}
            </h3>
            <p className="text-xs text-emerald-900/65 dark:text-emerald-200/75 mt-0.5">
              {t(
                lang,
                'Subject Officers සහ Section Heads සඳහා අදාළ අංශ (01–12) තෝරන්න. Divisional Secretary / Assistant DS ස්වයංක්‍රීයව අංශ 12ම බැලීමට අවසර ලබයි.',
                'Assign Subject Officers & Section Heads to specific sections (01–12). Divisional Secretary & Asst. DS automatically access all 12 sections.',
                'விடய உத்தியோகத்தர்கள் மற்றும் பிரிவுத் தலைவர்களுக்கு பிரிவுகளை (01–12) ஒதுக்கவும்.'
              )}
            </p>
          </div>

          {staffMembers.length === 0 ? (
            <div className="glass-surface rounded-2xl p-10 text-center text-xs text-emerald-900/65 dark:text-emerald-200/75">
              {t(
                lang,
                'තවමත් නිලධාරීන් ලියාපදිංචි වී නොමැත.',
                'No officers registered yet.',
                'உத்தியோகத்தர்கள் இன்னும் பதிவு செய்யப்படவில்லை.'
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {staffMembers.map((staff) => {
                const isExecRole =
                  staff.role === 'system_admin' ||
                  staff.role === 'divisional_secretary' ||
                  staff.role === 'assistant_ds';
                const sections = Array.isArray(staff.assignedSections)
                  ? staff.assignedSections
                  : [];

                return (
                  <div
                    key={staff.uid}
                    className="glass-surface rounded-2xl p-5 space-y-4 border border-emerald-900/12 dark:border-emerald-700/35"
                  >
                    {/* Header Row: Avatar + Name + Role + Status + Actions */}
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => {
                            setPhotoModalStaff(staff);
                            setPhotoInput(staff.photoURL || '');
                          }}
                          className="relative group shrink-0"
                          title={t(lang, 'ඡායාරූපය වෙනස් කරන්න', 'Edit Photo URL', 'புகைப்படம் மாற்று')}
                        >
                          {staff.photoURL ? (
                            <img
                              src={staff.photoURL}
                              alt={staff.displayName}
                              referrerPolicy="no-referrer"
                              className="w-12 h-12 rounded-2xl object-cover border border-emerald-900/20 dark:border-emerald-600/50"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-2xl bg-emerald-900/10 dark:bg-emerald-800/60 text-emerald-900 dark:text-emerald-100 font-bold flex items-center justify-center text-sm border border-emerald-900/15 dark:border-emerald-600/40">
                              {(staff.displayName || 'O').slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-900 text-white flex items-center justify-center shadow opacity-90 group-hover:opacity-100">
                            <Camera className="w-3 h-3" />
                          </span>
                        </button>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              defaultValue={staff.displayName}
                              onBlur={(e) => {
                                if (e.target.value.trim() && e.target.value !== staff.displayName) {
                                  onUpdateStaff(staff.uid, { displayName: e.target.value });
                                }
                              }}
                              className="font-bold text-sm text-emerald-950 dark:text-emerald-50 bg-transparent border-b border-transparent hover:border-emerald-900/25 focus:border-emerald-700 focus:outline-none px-0.5"
                            />
                            <span className="text-[11px] font-mono-tabular text-emerald-900/65 dark:text-emerald-200/70">
                              {staff.email}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              defaultValue={staff.designation}
                              placeholder="Designation"
                              onBlur={(e) => {
                                if (e.target.value !== staff.designation) {
                                  onUpdateStaff(staff.uid, { designation: e.target.value });
                                }
                              }}
                              className="w-60 max-w-full px-2.5 py-1 rounded-lg bg-white/80 dark:bg-emerald-950/70 border border-emerald-900/15 dark:border-emerald-700/50 text-xs text-emerald-950 dark:text-emerald-100"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <select
                          value={staff.role}
                          onChange={(e) => handleRoleChange(staff, e.target.value as StaffRole)}
                          className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-emerald-950 border border-emerald-900/15 dark:border-emerald-700/50 text-xs font-semibold text-emerald-950 dark:text-emerald-50"
                        >
                          {staff.role === 'officer' && <option value="officer">Officer (Legacy)</option>}
                          {ASSIGNABLE_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {STAFF_ROLE_LABELS[r][lang]}
                            </option>
                          ))}
                        </select>

                        <select
                          value={staff.status}
                          onChange={(e) =>
                            onUpdateStaff(staff.uid, { status: e.target.value as StaffStatus })
                          }
                          className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold ${
                            staff.status === 'active'
                              ? 'bg-emerald-50 dark:bg-emerald-950/70 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200'
                              : staff.status === 'pending'
                              ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
                              : 'bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-700 text-rose-900 dark:text-rose-200'
                          }`}
                        >
                          <option value="pending">Pending</option>
                          <option value="active">Active</option>
                          <option value="suspended">Suspended</option>
                        </select>

                        <button
                          type="button"
                          disabled={busyUid === staff.uid}
                          onClick={() => handleResetPassword(staff)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-200 text-xs font-semibold hover:bg-amber-100 dark:hover:bg-amber-900/60 disabled:opacity-50"
                          title="Send password reset link to officer email"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>{t(lang, 'මුරපද යළි සැකසුම', 'Reset Password', 'கடவுச்சொல் மீட்டமை')}</span>
                        </button>

                        {staff.uid !== currentUserUid && (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteStaff(staff)}
                            className="p-1.5 rounded-xl text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/60"
                            title="Remove staff record"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Section 01-12 Assignments */}
                    <div className="pt-3 border-t border-emerald-900/10 dark:border-emerald-700/35 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-emerald-950 dark:text-emerald-100">
                          {t(lang, 'පවරා ඇති අංශ (01–12):', 'Assigned Sections (01–12):', 'ஒதுக்கப்பட்ட பிரிவுகள் (01–12):')}
                        </span>
                        {!isExecRole && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateStaff(staff.uid, { assignedSections: ALL_SECTION_IDS })
                              }
                              className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 hover:underline"
                            >
                              {t(lang, 'අංශ 12ම ලබාදෙන්න', 'Select All 12', 'அனைத்து 12')}
                            </button>
                            <span aria-hidden="true">·</span>
                            <button
                              type="button"
                              onClick={() => onUpdateStaff(staff.uid, { assignedSections: [] })}
                              className="text-[11px] font-semibold text-rose-700 dark:text-rose-300 hover:underline"
                            >
                              {t(lang, 'හිස් කරන්න', 'Clear', 'அழி')}
                            </button>
                          </div>
                        )}
                      </div>

                      {isExecRole ? (
                        <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
                          {t(
                            lang,
                            '✓ අංශ 12ම නැරඹීමේ සහ අධීක්ෂණ අවසරය හිමිය (Executive / System Admin)',
                            '✓ Full oversight across all 12 Social Services sections',
                            '✓ அனைத்து 12 பிரிவுகளையும் பார்க்கும் அனுமதி'
                          )}
                        </p>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 text-[11px]">
                          {SERVICE_SECTIONS_12.map((sec) => {
                            const active = sections.includes(sec.id);
                            return (
                              <button
                                key={sec.id}
                                type="button"
                                onClick={() => handleToggleSectionForStaff(staff, sec.id)}
                                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-left transition-colors ${
                                  active
                                    ? 'bg-emerald-900 dark:bg-emerald-700 text-white border-emerald-900 dark:border-emerald-600 font-semibold'
                                    : 'bg-white/75 dark:bg-emerald-950/60 text-emerald-950/80 dark:text-emerald-200/80 border-emerald-900/15 dark:border-emerald-700/40 hover:border-emerald-600'
                                }`}
                              >
                                <span className="font-mono-tabular shrink-0">{sec.id}</span>
                                <span className="truncate">
                                  {lang === 'si' ? sec.shortSi : lang === 'ta' ? sec.shortTa : sec.shortEn}
                                </span>
                                {active && <Check className="w-3 h-3 ml-auto shrink-0" />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Granular Permissions Row */}
                    <div className="pt-2.5 border-t border-emerald-900/10 dark:border-emerald-700/35 flex flex-wrap items-center gap-4 text-xs">
                      {(
                        [
                          ['canCreateBeneficiary', t(lang, 'එක් කිරීම (Add)', 'Add', 'சேர்')],
                          ['canEditBeneficiary', t(lang, 'සංස්කරණය (Edit)', 'Edit', 'திருத்து')],
                          ['canDeleteBeneficiary', t(lang, 'මැකීම (Delete)', 'Delete', 'நீக்கு')],
                          ['canManageWelfare', t(lang, 'වැඩසටහන් / ආධාර', 'Welfare & Programs', 'திட்டங்கள்')],
                          ['canSyncSheets', t(lang, 'Google Sheets', 'Google Sheets', 'Sheets')],
                          ['canExportData', t(lang, 'CSV බාගැනීම', 'Export CSV', 'CSV ஏற்றுமதி')],
                        ] as const
                      ).map(([permKey, label]) => (
                        <label
                          key={permKey}
                          className="inline-flex items-center gap-1.5 cursor-pointer text-emerald-950 dark:text-emerald-100"
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(staff[permKey])}
                            onChange={() => togglePerm(staff, permKey)}
                            className="w-4 h-4 accent-emerald-800 cursor-pointer"
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {subView === 'provision' && (
        <section className="glass-surface rounded-2xl p-6 md:p-7 space-y-5">
          <div>
            <h3 className="text-base font-bold text-emerald-950 dark:text-emerald-50 flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-emerald-700 dark:text-emerald-300" />
              <span>
                {t(
                  lang,
                  'නව නිලධාරියෙකු සඳහා ගිණුමක් හා මුරපදයක් සාදන්න',
                  'Provision New Officer Account (Email + Password)',
                  'புதிய உத்தியோகத்தர் கணக்கு & கடவுச்சொல் உருவாக்கவும்'
                )}
              </span>
            </h3>
            <p className="text-xs text-emerald-900/70 dark:text-emerald-200/75 mt-1">
              {t(
                lang,
                'System Admin හට නිලධාරීන්ගේ Email, තාවකාලික මුරපදය, තනතුර, ඡායාරූපය සහ අංශ 12න් අදාළ අංශ පත් කර ගිණුම් සෑදිය හැක. (Firebase Console හි Email/Password පිවිසුම සක්‍රිය කර තිබිය යුතුය.)',
                'Create an active staff account with Email, initial Password, Designation, Photo URL, Role, and assigned sections without leaving your admin session.',
                'மின்னஞ்சல், தற்காலிக கடவுச்சொல், பதவி மற்றும் பிரிவுகளுடன் உத்தியோகத்தர் கணக்கை உருவாக்கவும்.'
              )}
            </p>
          </div>

          <form onSubmit={handleProvisionSubmit} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-emerald-950 dark:text-emerald-100 mb-1">
                  {t(lang, 'සම්පූර්ණ නම *', 'Full Name *', 'முழுப் பெயர் *')}
                </label>
                <input
                  type="text"
                  required
                  value={provName}
                  onChange={(e) => setProvName(e.target.value)}
                  placeholder="කේ. ඒ. නයනා කුමාරි"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/90 dark:bg-emerald-950/70 border border-emerald-900/15 dark:border-emerald-700/50 text-sm text-emerald-950 dark:text-emerald-50"
                />
              </div>
              <div>
                <label className="block font-semibold text-emerald-950 dark:text-emerald-100 mb-1">
                  {t(lang, 'තනතුර (Designation) *', 'Designation *', 'பதவி *')}
                </label>
                <input
                  type="text"
                  required
                  value={provDesignation}
                  onChange={(e) => setProvDesignation(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/90 dark:bg-emerald-950/70 border border-emerald-900/15 dark:border-emerald-700/50 text-sm text-emerald-950 dark:text-emerald-50"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block font-semibold text-emerald-950 dark:text-emerald-100 mb-1">
                  {t(lang, 'Email ලිපිනය *', 'Email Address *', 'மின்னஞ்சல் *')}
                </label>
                <input
                  type="email"
                  required
                  value={provEmail}
                  onChange={(e) => setProvEmail(e.target.value)}
                  placeholder="officer@gmail.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/90 dark:bg-emerald-950/70 border border-emerald-900/15 dark:border-emerald-700/50 text-sm text-emerald-950 dark:text-emerald-50"
                />
              </div>
              <div>
                <label className="block font-semibold text-emerald-950 dark:text-emerald-100 mb-1">
                  {t(lang, 'තාවකාලික මුරපදය (අවම 6) *', 'Initial Password (min 6) *', 'தற்காலிக கடவுச்சொல் *')}
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={provPassword}
                  onChange={(e) => setProvPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/90 dark:bg-emerald-950/70 border border-emerald-900/15 dark:border-emerald-700/50 text-sm text-emerald-950 dark:text-emerald-50"
                />
              </div>
              <div>
                <label className="block font-semibold text-emerald-950 dark:text-emerald-100 mb-1">
                  {t(lang, 'භූමිකාව (Role) *', 'Role *', 'பங்கு *')}
                </label>
                <select
                  value={provRole}
                  onChange={(e) => setProvRole(e.target.value as StaffRole)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/90 dark:bg-emerald-950 border border-emerald-900/15 dark:border-emerald-700/50 text-sm font-semibold text-emerald-950 dark:text-emerald-50"
                >
                  {ASSIGNABLE_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {STAFF_ROLE_LABELS[r][lang]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-emerald-950 dark:text-emerald-100 mb-1">
                {t(lang, 'පැතිකඩ ඡායාරූප සබැඳිය (Profile Photo URL - විකල්ප)', 'Profile Photo URL (Optional)', 'சுயவிவரப் புகைப்பட இணைப்பு')}
              </label>
              <input
                type="url"
                value={provPhoto}
                onChange={(e) => setProvPhoto(e.target.value)}
                placeholder="https://..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/90 dark:bg-emerald-950/70 border border-emerald-900/15 dark:border-emerald-700/50 text-sm text-emerald-950 dark:text-emerald-50"
              />
            </div>

            {provRole !== 'system_admin' &&
              provRole !== 'divisional_secretary' &&
              provRole !== 'assistant_ds' && (
                <div className="space-y-2">
                  <label className="block font-semibold text-emerald-950 dark:text-emerald-100">
                    {t(lang, 'පවරන අංශ (01–12):', 'Assign Sections (01–12):', 'பிரிவுகளை ஒதுக்குக (01–12):')}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                    {SERVICE_SECTIONS_12.map((sec) => {
                      const active = provSections.includes(sec.id);
                      return (
                        <button
                          key={sec.id}
                          type="button"
                          onClick={() =>
                            setProvSections((prev) =>
                              prev.includes(sec.id)
                                ? prev.filter((s) => s !== sec.id)
                                : [...prev, sec.id]
                            )
                          }
                          className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-left text-[11px] ${
                            active
                              ? 'bg-emerald-900 dark:bg-emerald-700 text-white border-emerald-900 font-semibold'
                              : 'bg-white/80 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-100 border-emerald-900/15 dark:border-emerald-700/40'
                          }`}
                        >
                          <span className="font-mono-tabular">{sec.id}</span>
                          <span className="truncate">
                            {lang === 'si' ? sec.shortSi : lang === 'ta' ? sec.shortTa : sec.shortEn}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

            <div className="pt-2">
              <button
                type="submit"
                disabled={provBusy}
                className="px-6 py-2.5 rounded-xl bg-emerald-900 dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-60"
              >
                {provBusy
                  ? t(lang, 'සාදමින් පවතී...', 'Creating Account...', 'உருவாக்குகிறது...')
                  : t(lang, 'නිලධාරී ගිණුම සාදා සක්‍රිය කරන්න', 'Create & Activate Officer Account', 'கணக்கை உருவாக்கி செயல்படுத்து')}
              </button>
            </div>
          </form>
        </section>
      )}

      {subView === 'audit' && (
        <div className="glass-surface rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-emerald-900/10 dark:border-emerald-700/35 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-emerald-950 dark:text-emerald-50">
                {t(lang, 'පද්ධති ක්‍රියාකාරකම් ලොගය', 'Tamper-Evident Audit Trail', 'தணிக்கை பதிவு')}
              </h3>
              <p className="text-xs text-emerald-900/65 dark:text-emerald-200/75">
                {isSuperAdmin
                  ? 'Full visibility (Staff + Super Admin actions).'
                  : 'Shows all Officer, Section Head, Executive, and System Admin activity.'}
              </p>
            </div>
            <Shield className="w-5 h-5 text-emerald-800 dark:text-emerald-300" />
          </div>
          {visibleLogs.length === 0 ? (
            <div className="p-10 text-center text-xs text-emerald-900/65 dark:text-emerald-200/75">
              No audit log entries recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-emerald-900/8 dark:divide-emerald-800/40">
              {visibleLogs.map((log) => (
                <div
                  key={log.id}
                  className="px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <p className="font-semibold text-emerald-950 dark:text-emerald-50">
                      {log.action} ·{' '}
                      <span className="text-emerald-800 dark:text-emerald-300">{log.targetType}</span>
                    </p>
                    <p className="text-emerald-900/75 dark:text-emerald-200/80">{log.details}</p>
                  </div>
                  <div className="text-left sm:text-right text-[11px] text-emerald-900/70 dark:text-emerald-200/75 shrink-0">
                    <p className="font-semibold text-emerald-950 dark:text-emerald-100">
                      {log.actorName}
                    </p>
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
                  {t(
                    lang,
                    'System Admin හට නොපෙනෙන Super Admin පාලන මැදිරිය',
                    'Invisible Super Admin Governance Vault',
                    'மறைமுக Super Admin கட்டுப்பாட்டுப் பகுதி'
                  )}
                </h3>
                <p className="text-xs text-emerald-100/85 mt-1 leading-relaxed">
                  Accounts listed here are stored in an isolated Firestore collection (/super_admins) completely inaccessible to System Admins and Officers.
                </p>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-5 glass-surface rounded-2xl p-6 space-y-4">
              <h4 className="text-sm font-bold text-emerald-950 dark:text-emerald-50 flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-emerald-800 dark:text-emerald-300" />
                <span>Designate Hidden Super Admin</span>
              </h4>
              {saNotice && (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 p-3 text-xs text-rose-800 dark:text-rose-200">
                  {saNotice}
                </div>
              )}
              <form onSubmit={handleAddSuperAdminSubmit} className="space-y-3">
                <input
                  type="text"
                  required
                  value={saUid}
                  onChange={(e) => setSaUid(e.target.value)}
                  placeholder="Firebase User UID"
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-emerald-950/70 border border-emerald-900/15 dark:border-emerald-700/50 text-xs font-mono-tabular text-emerald-950 dark:text-emerald-50"
                />
                <input
                  type="email"
                  required
                  value={saEmail}
                  onChange={(e) => setSaEmail(e.target.value)}
                  placeholder="Google Email"
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-emerald-950/70 border border-emerald-900/15 dark:border-emerald-700/50 text-xs text-emerald-950 dark:text-emerald-50"
                />
                <input
                  type="text"
                  required
                  value={saName}
                  onChange={(e) => setSaName(e.target.value)}
                  placeholder="Display Name"
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-emerald-950/70 border border-emerald-900/15 dark:border-emerald-700/50 text-xs text-emerald-950 dark:text-emerald-50"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-emerald-950 text-amber-200 text-xs font-semibold hover:bg-emerald-900 transition-colors"
                >
                  Add to Hidden Super Admin Vault
                </button>
              </form>
            </section>

            <section className="lg:col-span-7 glass-surface rounded-2xl p-6 space-y-4">
              <h4 className="text-sm font-bold text-emerald-950 dark:text-emerald-50 flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-emerald-800 dark:text-emerald-300" />
                <span>Active Hidden Super Admins</span>
              </h4>
              <div className="divide-y divide-emerald-900/10 dark:divide-emerald-800/40 border border-emerald-900/10 dark:border-emerald-700/40 rounded-xl bg-white/75 dark:bg-emerald-950/50">
                <div className="px-4 py-3 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold text-emerald-950 dark:text-emerald-50">Primary Root Super Admin</p>
                    <p className="text-emerald-900/70 dark:text-emerald-200/75 font-mono-tabular">
                      {BOOTSTRAP_SUPER_ADMIN_EMAIL}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-emerald-800 dark:text-emerald-300 font-semibold">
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
                      <p className="font-bold text-emerald-950 dark:text-emerald-50">{sa.displayName}</p>
                      <p className="text-emerald-900/70 dark:text-emerald-200/75 font-mono-tabular">
                        {sa.email} · {sa.uid}
                      </p>
                    </div>
                    {sa.uid !== currentUserUid && (
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveSa(sa)}
                        className="p-1.5 rounded-lg text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/60"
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

      {/* Photo URL Modal */}
      {photoModalStaff && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-emerald-950/50 dark:bg-black/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-surface max-w-md w-full rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-emerald-950 dark:text-emerald-50">
                {t(lang, 'නිලධාරී පැතිකඩ ඡායාරූපය', 'Officer Profile Photo URL', 'சுயவிவரப் புகைப்பட இணைப்பு')}
              </h4>
              <button
                type="button"
                onClick={() => setPhotoModalStaff(null)}
                className="p-1 rounded-lg text-emerald-900/60 dark:text-emerald-200/70"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-emerald-900/75 dark:text-emerald-200/80">
              {photoModalStaff.displayName} ({photoModalStaff.designation})
            </p>
            <input
              type="url"
              value={photoInput}
              onChange={(e) => setPhotoInput(e.target.value)}
              placeholder="https://..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-emerald-950/70 border border-emerald-900/15 dark:border-emerald-700/50 text-xs text-emerald-950 dark:text-emerald-50"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPhotoModalStaff(null)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-900/5 dark:bg-emerald-900/40 text-emerald-900 dark:text-emerald-100"
              >
                {t(lang, 'අවලංගු', 'Cancel', 'ரத்து')}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onUpdateStaff(photoModalStaff.uid, { photoURL: photoInput.trim() });
                  setPhotoModalStaff(null);
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-900 dark:bg-emerald-600 text-white"
              >
                {t(lang, 'සුරකින්න', 'Save Photo', 'சேமி')}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDeleteStaff)}
        lang={lang}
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
        lang={lang}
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
