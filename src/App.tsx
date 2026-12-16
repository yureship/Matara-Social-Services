import React, { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { LogOut, RefreshCw } from 'lucide-react';
import {
  AppLanguage,
  AuditLogEntry,
  Beneficiary,
  StaffMember,
  SuperAdminRecord,
  SystemSetting,
  WelfareActivity,
  WelfareCategory,
  WelfareStatus,
} from './types';
import {
  setSheetsAccessToken,
  signInBasicGoogle,
  signInWithGoogleWorkspace,
  signOutUser,
  subscribeToAuth,
} from './services/firebase';
import {
  addSuperAdmin,
  batchImportBeneficiaries,
  BeneficiaryInput,
  createBeneficiary,
  createWelfareActivity,
  deleteBeneficiary,
  deleteStaffMember,
  deleteWelfareActivity,
  getSheetSetting,
  listAuditLogs,
  listBeneficiaries,
  listStaffMembers,
  listSuperAdmins,
  listWelfareActivities,
  logAuditAction,
  removeSuperAdmin,
  ResolvedIdentity,
  resolveUserIdentity,
  saveSheetSetting,
  updateBeneficiary,
  updateStaffMember,
  updateWelfareActivity,
  WelfareInput,
} from './services/firestoreService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SriLankaEmblem } from './components/SriLankaEmblem';
import { PendingAccessScreen, SignedOutPortal } from './components/SignedOutPortal';
import { DashboardAnalytics } from './components/DashboardAnalytics';
import { BeneficiaryRegistry } from './components/BeneficiaryRegistry';
import { WelfareActivities } from './components/WelfareActivities';
import { SheetsAndServerlessHub } from './components/SheetsAndServerlessHub';
import { AccessControlPanel } from './components/AccessControlPanel';

type ActiveTab = 'dashboard' | 'registry' | 'welfare' | 'sheets' | 'access';

function WorkspaceApp() {
  const [lang, setLang] = useState<AppLanguage>('si');
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [identity, setIdentity] = useState<ResolvedIdentity | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [welfareFilterCategory, setWelfareFilterCategory] = useState<WelfareCategory | 'all'>('all');
  const [preselectedBenForWelfare, setPreselectedBenForWelfare] = useState<Beneficiary | null>(null);

  const [loadingData, setLoadingData] = useState(false);
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [welfareActivities, setWelfareActivities] = useState<WelfareActivity[]>([]);
  const [sheetSetting, setSheetSetting] = useState<SystemSetting | null>(null);
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([]);
  const [superAdmins, setSuperAdmins] = useState<SuperAdminRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  const loadWorkspaceData = useCallback(async (resolved: ResolvedIdentity) => {
    if (!resolved.isActive && !resolved.isSuperAdmin) return;
    setLoadingData(true);
    try {
      const [bens, welfare, setting] = await Promise.all([
        listBeneficiaries(),
        listWelfareActivities(),
        getSheetSetting(),
      ]);
      setBeneficiaries(bens);
      setWelfareActivities(welfare);
      setSheetSetting(setting);

      if (resolved.isSystemAdmin || resolved.isSuperAdmin) {
        const [staff, logs] = await Promise.all([
          listStaffMembers(),
          listAuditLogs(resolved.isSuperAdmin),
        ]);
        setStaffMembers(staff);
        setAuditLogs(logs);
      }

      if (resolved.isSuperAdmin) {
        const saList = await listSuperAdmins();
        setSuperAdmins(saList);
      } else {
        setSuperAdmins([]);
      }
    } finally {
      setLoadingData(false);
    }
  }, []);

  const refreshIdentityAndData = useCallback(
    async (currentUser: User) => {
      const resolved = await resolveUserIdentity(currentUser);
      setIdentity(resolved);
      if (resolved.isActive || resolved.isSuperAdmin) {
        await loadWorkspaceData(resolved);
      }
    },
    [loadWorkspaceData]
  );

  useEffect(() => {
    const unsubscribe = subscribeToAuth(async (firebaseUser, isSigningInNow) => {
      if (isSigningInNow) {
        return;
      }
      if (firebaseUser) {
        setUser(firebaseUser);
        try {
          await refreshIdentityAndData(firebaseUser);
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Unable to verify staff profile.';
          setAuthNotice(msg.startsWith('{') ? 'Database access verification failed. Please sign in again.' : msg);
          setUser(null);
        } finally {
          setIsCheckingAuth(false);
        }
      } else {
        setUser(null);
        setIdentity(null);
        setBeneficiaries([]);
        setWelfareActivities([]);
        setStaffMembers([]);
        setSuperAdmins([]);
        setAuditLogs([]);
        setIsCheckingAuth(false);
      }
    });
    return unsubscribe;
  }, [refreshIdentityAndData]);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const { user: signedUser, sheetsToken } = await signInBasicGoogle();
      if (sheetsToken) setSheetsAccessToken(sheetsToken);
      await refreshIdentityAndData(signedUser);
      setUser(signedUser);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      const msg = err instanceof Error ? err.message : '';
      if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
        setAuthNotice(
          lang === 'si'
            ? 'Google පිවිසුම් කවුළුව සම්පූර්ණ කිරීමට පෙර වැසී ඇත (Popup Closed). කරුණාකර Popups සඳහා අවසර දී නැවත උත්සාහ කරන්න, නැතහොත් පහත සබැඳියෙන් නව Tab එකක App එක විවෘත කර පිවිසෙන්න.'
            : 'The Google sign-in popup was closed before completing sign-in. Please allow popups and try again, or open the app in a new browser tab using the link below.'
        );
      } else if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
        setAuthNotice(
          lang === 'si'
            ? 'බ්‍රවුසරය මගින් Google පිවිසුම් කවුළුව අවහිර කර ඇත (Popup Blocked). කරුණාකර Popups සඳහා අවසර ලබා දී නැවත උත්සාහ කරන්න.'
            : 'Your browser blocked the Google sign-in popup. Please enable popups for this site or open the app in a new tab.'
        );
      } else if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
        setAuthNotice(
          lang === 'si'
            ? 'මෙම Domain නාමය Firebase Authentication හි Authorized Domains වෙත එක් කර නොමැත.'
            : 'This domain is not yet listed in Firebase Authentication Authorized Domains.'
        );
      } else {
        setAuthNotice(
          msg || 'Sign-in was cancelled or blocked. Please allow pop-ups and try again.'
        );
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleReauthorizeSheets = async (): Promise<string | null> => {
    const { sheetsToken } = await signInWithGoogleWorkspace();
    if (sheetsToken) setSheetsAccessToken(sheetsToken);
    return sheetsToken;
  };

  const handleSignOut = async () => {
    await signOutUser();
    setActiveTab('dashboard');
  };

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6">
        <SriLankaEmblem className="w-16 h-16 animate-pulse" />
        <p className="text-sm font-semibold text-emerald-950">
          මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය · සමාජ සේවා අංශය...
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <SignedOutPortal
        onSignIn={handleSignIn}
        isSigningIn={isSigningIn}
        notice={authNotice}
        lang={lang}
        onToggleLang={() => setLang((prev) => (prev === 'si' ? 'en' : 'si'))}
      />
    );
  }

  if (!identity || (!identity.isActive && !identity.isSuperAdmin)) {
    return (
      <PendingAccessScreen
        staffProfile={identity?.staffProfile ?? null}
        lang={lang}
        onSignOut={handleSignOut}
        onRefresh={() => refreshIdentityAndData(user)}
        onSwitchAccount={handleSignIn}
        switchBusy={isSigningIn}
        switchNotice={authNotice}
      />
    );
  }

  // Resolve permissions
  const perms = identity.isSuperAdmin || identity.isSystemAdmin
    ? {
        canCreate: true,
        canEdit: true,
        canDelete: true,
        canManageWelfare: true,
        canSyncSheets: true,
        canExport: true,
      }
    : {
        canCreate: Boolean(identity.staffProfile?.canCreateBeneficiary),
        canEdit: Boolean(identity.staffProfile?.canEditBeneficiary),
        canDelete: Boolean(identity.staffProfile?.canDeleteBeneficiary),
        canManageWelfare: Boolean(identity.staffProfile?.canManageWelfare),
        canSyncSheets: Boolean(identity.staffProfile?.canSyncSheets),
        canExport: Boolean(identity.staffProfile?.canExportData),
      };

  const showAdminTab = identity.isSystemAdmin || identity.isSuperAdmin;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 glass-surface border-b border-emerald-900/12 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
          >
            <SriLankaEmblem className="w-8 h-8 shrink-0" />
            <span className="font-display font-bold text-sm sm:text-base text-emerald-950">
              {lang === 'si' ? 'මාතර සමාජ සේවා' : 'Matara Social Services'}
            </span>
          </button>

          {/* Zone 2: 4-5 Single-Line Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-emerald-900/75">
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'dashboard'
                  ? 'border-emerald-800 text-emerald-950 font-semibold'
                  : 'border-transparent hover:text-emerald-950'
              }`}
            >
              {lang === 'si' ? 'විශ්ලේෂණ' : 'Analytics'}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('registry')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'registry'
                  ? 'border-emerald-800 text-emerald-950 font-semibold'
                  : 'border-transparent hover:text-emerald-950'
              }`}
            >
              {lang === 'si' ? 'ප්‍රතිලාභී ලේඛනය' : 'Beneficiaries'}
            </button>
            <button
              type="button"
              onClick={() => {
                setWelfareFilterCategory('all');
                setActiveTab('welfare');
              }}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'welfare'
                  ? 'border-emerald-800 text-emerald-950 font-semibold'
                  : 'border-transparent hover:text-emerald-950'
              }`}
            >
              {lang === 'si' ? 'සමාජ සේවා ආධාර' : 'Social Welfare'}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('sheets')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'sheets'
                  ? 'border-emerald-800 text-emerald-950 font-semibold'
                  : 'border-transparent hover:text-emerald-950'
              }`}
            >
              {lang === 'si' ? 'Google Sheets' : 'Sheets & Sync'}
            </button>
            {showAdminTab && (
              <button
                type="button"
                onClick={() => setActiveTab('access')}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  activeTab === 'access'
                    ? 'border-emerald-800 text-emerald-950 font-semibold'
                    : 'border-transparent hover:text-emerald-950'
                }`}
              >
                {lang === 'si' ? 'ප්‍රවේශ පාලනය' : 'Access Control'}
              </button>
            )}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-900 text-white text-xs font-semibold hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{lang === 'si' ? 'ඉවත් වන්න' : 'Sign Out'}</span>
            </button>
          </div>
        </div>

        {/* Mobile Nav Strip */}
        <div className="flex md:hidden items-center gap-2 overflow-x-auto px-4 pb-2.5 text-xs font-semibold">
          {(
            [
              ['dashboard', lang === 'si' ? 'විශ්ලේෂණ' : 'Analytics'],
              ['registry', lang === 'si' ? 'ලේඛනය' : 'Registry'],
              ['welfare', lang === 'si' ? 'ආධාර' : 'Welfare'],
              ['sheets', 'Sheets'],
              ...(showAdminTab ? [['access', lang === 'si' ? 'පාලනය' : 'Access']] : []),
            ] as [ActiveTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 ${
                activeTab === id
                  ? 'bg-emerald-900 text-white'
                  : 'bg-white/80 text-emerald-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* Workspace Context Bar (Below Top Bar) */}
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-5 pb-2 flex flex-wrap items-center justify-between gap-3 text-xs no-print">
        <div className="flex items-center gap-2 text-emerald-900/75">
          <span className="font-semibold text-emerald-950">
            {lang === 'si'
              ? 'මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය — සමාජ සේවා අංශය'
              : 'Matara Divisional Secretariat — Social Services Division'}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {user.displayName || user.email}
            {identity.isSuperAdmin
              ? ' (Super Admin)'
              : identity.isSystemAdmin
              ? ' (System Admin)'
              : ` (${identity.staffProfile?.designation || 'Officer'})`}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadWorkspaceData(identity)}
            disabled={loadingData}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/75 border border-emerald-900/12 text-emerald-900 font-medium hover:bg-white transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
            <span>{lang === 'si' ? 'යාවත්කාලීන' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            onClick={() => setLang((prev) => (prev === 'si' ? 'en' : 'si'))}
            className="px-3 py-1.5 rounded-lg bg-white/75 border border-emerald-900/12 text-emerald-900 font-semibold hover:bg-white transition-colors"
          >
            {lang === 'si' ? 'English' : 'සිංහල'}
          </button>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 pb-12">
        {loadingData && beneficiaries.length === 0 ? (
          <div className="glass-surface rounded-2xl p-8 space-y-4">
            <div className="h-6 w-56 rounded-lg bg-emerald-900/10 animate-pulse" />
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-28 rounded-2xl bg-emerald-900/8 animate-pulse" />
              ))}
            </div>
            <div className="h-48 rounded-2xl bg-emerald-900/6 animate-pulse" />
          </div>
        ) : (
          <>
            {activeTab === 'dashboard' && (
              <DashboardAnalytics
                beneficiaries={beneficiaries}
                welfareActivities={welfareActivities}
                lang={lang}
                onNavigateTab={(tab, filterCategory) => {
                  if (filterCategory) setWelfareFilterCategory(filterCategory);
                  setActiveTab(tab);
                }}
              />
            )}

            {activeTab === 'registry' && (
              <BeneficiaryRegistry
                beneficiaries={beneficiaries}
                welfareActivities={welfareActivities}
                lang={lang}
                canCreate={perms.canCreate}
                canEdit={perms.canEdit}
                canDelete={perms.canDelete}
                canExport={perms.canExport}
                onCreateBeneficiary={async (input: BeneficiaryInput) => {
                  const id = await createBeneficiary(input, user);
                  await logAuditAction({
                    user,
                    identity,
                    action: 'CREATE_BENEFICIARY',
                    targetType: 'beneficiaries',
                    targetId: id,
                    details: `Registered ${input.name} (${input.fileNo})`,
                  });
                  await loadWorkspaceData(identity);
                }}
                onUpdateBeneficiary={async (id: string, input: BeneficiaryInput) => {
                  await updateBeneficiary(id, input, user);
                  await logAuditAction({
                    user,
                    identity,
                    action: 'UPDATE_BENEFICIARY',
                    targetType: 'beneficiaries',
                    targetId: id,
                    details: `Updated ${input.name} (${input.fileNo})`,
                  });
                  await loadWorkspaceData(identity);
                }}
                onDeleteBeneficiary={async (b: Beneficiary) => {
                  await deleteBeneficiary(b.id);
                  await logAuditAction({
                    user,
                    identity,
                    action: 'DELETE_BENEFICIARY',
                    targetType: 'beneficiaries',
                    targetId: b.id,
                    details: `Deleted ${b.name} (${b.fileNo})`,
                  });
                  await loadWorkspaceData(identity);
                }}
                onOpenWelfareForBeneficiary={(b: Beneficiary) => {
                  setPreselectedBenForWelfare(b);
                  setWelfareFilterCategory('all');
                  setActiveTab('welfare');
                }}
              />
            )}

            {activeTab === 'welfare' && (
              <WelfareActivities
                beneficiaries={beneficiaries}
                welfareActivities={welfareActivities}
                lang={lang}
                canManageWelfare={perms.canManageWelfare}
                isSystemOrSuperAdmin={identity.isSystemAdmin || identity.isSuperAdmin}
                canExport={perms.canExport}
                initialCategory={welfareFilterCategory}
                preselectedBeneficiary={preselectedBenForWelfare}
                onClearPreselected={() => setPreselectedBenForWelfare(null)}
                onCreateWelfare={async (input: WelfareInput) => {
                  const id = await createWelfareActivity(input, user);
                  await logAuditAction({
                    user,
                    identity,
                    action: 'CREATE_WELFARE',
                    targetType: 'welfare_activities',
                    targetId: id,
                    details: `${input.serviceTitle} (${input.amountOrQty}) for ${input.beneficiaryName}`,
                  });
                  await loadWorkspaceData(identity);
                }}
                onUpdateWelfareStatus={async (id: string, status: WelfareStatus) => {
                  await updateWelfareActivity(id, { status });
                  await logAuditAction({
                    user,
                    identity,
                    action: 'UPDATE_WELFARE_STATUS',
                    targetType: 'welfare_activities',
                    targetId: id,
                    details: `Changed welfare status to ${status}`,
                  });
                  await loadWorkspaceData(identity);
                }}
                onDeleteWelfare={async (activity: WelfareActivity) => {
                  await deleteWelfareActivity(activity.id);
                  await logAuditAction({
                    user,
                    identity,
                    action: 'DELETE_WELFARE',
                    targetType: 'welfare_activities',
                    targetId: activity.id,
                    details: `Deleted ${activity.serviceTitle} for ${activity.beneficiaryName}`,
                  });
                  await loadWorkspaceData(identity);
                }}
              />
            )}

            {activeTab === 'sheets' && (
              <SheetsAndServerlessHub
                beneficiaries={beneficiaries}
                sheetSetting={sheetSetting}
                lang={lang}
                canSyncSheets={perms.canSyncSheets}
                onReauthorizeSheets={handleReauthorizeSheets}
                onSaveSetting={async (setting) => {
                  await saveSheetSetting(setting, user);
                  await loadWorkspaceData(identity);
                }}
                onImportRows={async (rows, sourceLabel) => {
                  const count = await batchImportBeneficiaries(rows, user);
                  await logAuditAction({
                    user,
                    identity,
                    action: 'IMPORT_GOOGLE_SHEET',
                    targetType: 'beneficiaries',
                    targetId: 'batch_import',
                    details: `Imported ${count} rows from ${sourceLabel}`,
                  });
                  await loadWorkspaceData(identity);
                  return count;
                }}
              />
            )}

            {activeTab === 'access' && showAdminTab && (
              <AccessControlPanel
                currentUserUid={user.uid}
                isSuperAdmin={identity.isSuperAdmin}
                staffMembers={staffMembers}
                superAdmins={superAdmins}
                auditLogs={auditLogs}
                lang={lang}
                onUpdateStaff={async (uid, updates) => {
                  await updateStaffMember(uid, updates);
                  await logAuditAction({
                    user,
                    identity,
                    action: 'UPDATE_OFFICER_ACCESS',
                    targetType: 'staff',
                    targetId: uid,
                    details: `Updated permissions/status (${JSON.stringify(updates)})`,
                  });
                  await loadWorkspaceData(identity);
                }}
                onDeleteStaff={async (staff) => {
                  await deleteStaffMember(staff.uid);
                  await logAuditAction({
                    user,
                    identity,
                    action: 'DELETE_STAFF',
                    targetType: 'staff',
                    targetId: staff.uid,
                    details: `Removed officer ${staff.email}`,
                  });
                  await loadWorkspaceData(identity);
                }}
                onAddSuperAdmin={async (uid, email, displayName) => {
                  await addSuperAdmin({ uid, email, displayName, addedByUid: user.uid });
                  await logAuditAction({
                    user,
                    identity,
                    action: 'ADD_SUPER_ADMIN',
                    targetType: 'super_admins',
                    targetId: uid,
                    details: `Added hidden super admin ${email}`,
                  });
                  await loadWorkspaceData(identity);
                }}
                onRemoveSuperAdmin={async (record) => {
                  await removeSuperAdmin(record.uid);
                  await logAuditAction({
                    user,
                    identity,
                    action: 'REMOVE_SUPER_ADMIN',
                    targetType: 'super_admins',
                    targetId: record.uid,
                    details: `Removed hidden super admin ${record.email}`,
                  });
                  await loadWorkspaceData(identity);
                }}
              />
            )}
          </>
        )}
      </main>

      <footer className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 border-t border-emerald-900/10 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900/60 no-print">
        <span>
          {lang === 'si'
            ? 'මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය · සමාජ සේවා අංශය'
            : 'Matara Divisional Secretariat · Social Services Division'}
        </span>
        <span>
          {lang === 'si'
            ? 'ආබාධිත හා වැඩිහිටි සුබසාධන දත්ත පද්ධතිය'
            : 'Disabled & Elderly Welfare Management System'}
        </span>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
