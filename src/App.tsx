import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Camera,
  Check,
  KeyRound,
  LogOut,
  Moon,
  RefreshCw,
  Sun,
  UserCircle2,
  X,
} from 'lucide-react';
import {
  AppLanguage,
  AuditLogEntry,
  Beneficiary,
  DivisionProgramModule,
  DivisionProgramRecord,
  SectionId,
  StaffMember,
  SuperAdminRecord,
  SystemSetting,
  ThemeMode,
  VoluntaryOrg,
  WelfareActivity,
  WelfareCategory,
  WelfareStatus,
} from './types';
import {
  changeCurrentUserPassword,
  createStaffEmailAccount,
  reloadCurrentUser,
  sendResetPasswordEmail,
  sendVerificationToCurrentUser,
  setSheetsAccessToken,
  signInBasicGoogle,
  signInWithEmail,
  signInWithGoogleWorkspace,
  signOutUser,
  subscribeToAuth,
} from './services/firebase';
import {
  addSuperAdmin,
  batchImportBeneficiaries,
  BeneficiaryInput,
  createBeneficiary,
  createDivisionProgram,
  createStaffProfileByAdmin,
  createVoluntaryOrg,
  createWelfareActivity,
  deleteBeneficiary,
  deleteDivisionProgram,
  deleteStaffMember,
  deleteVoluntaryOrg,
  deleteWelfareActivity,
  DivisionProgramInput,
  listAllSheetSettings,
  listAuditLogs,
  listBeneficiaries,
  listDivisionPrograms,
  listStaffMembers,
  listSuperAdmins,
  listVoluntaryOrgs,
  listWelfareActivities,
  logAuditAction,
  removeSuperAdmin,
  ResolvedIdentity,
  resolveUserIdentity,
  saveSheetSetting,
  updateBeneficiary,
  updateDivisionProgram,
  updateOwnPhotoUrl,
  updateStaffMember,
  updateVoluntaryOrg,
  updateWelfareActivity,
  VoluntaryOrgInput,
  WelfareInput,
} from './services/firestoreService';
import { MATARA_GN_DIVISIONS, STAFF_ROLE_LABELS } from './utils/sriLankaUtils';
import { APP_STRINGS, t } from './utils/i18n';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SriLankaEmblem, StateEmblemWatermark } from './components/SriLankaEmblem';
import {
  PendingAccessScreen,
  SignedOutPortal,
  UnverifiedEmailScreen,
} from './components/SignedOutPortal';
import { DashboardAnalytics } from './components/DashboardAnalytics';
import { BeneficiaryRegistry } from './components/BeneficiaryRegistry';
import { WelfareActivities } from './components/WelfareActivities';
import { DivisionProgramsHub } from './components/DivisionProgramsHub';
import { VoluntaryOrgsPanel } from './components/VoluntaryOrgsPanel';
import { SheetsAndServerlessHub } from './components/SheetsAndServerlessHub';
import { AccessControlPanel } from './components/AccessControlPanel';

type ActiveTab = 'dashboard' | 'registry' | 'welfare' | 'orgs' | 'sheets' | 'access';

const LANG_STORAGE_KEY = 'matara_ss_lang';
const THEME_STORAGE_KEY = 'matara_ss_theme';

function getInitialLang(): AppLanguage {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'si' || saved === 'en' || saved === 'ta') return saved;
  } catch {
    // ignore
  }
  return 'si';
}

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore
  }
  return 'light';
}

function WorkspaceApp() {
  const [lang, setLang] = useState<AppLanguage>(getInitialLang);
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [identity, setIdentity] = useState<ResolvedIdentity | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [welfareSubTab, setWelfareSubTab] = useState<'citizen_aid' | 'allied_programs'>('citizen_aid');
  const [welfareFilterCategory, setWelfareFilterCategory] = useState<WelfareCategory | 'all'>('all');
  const [programFilterModule, setProgramFilterModule] = useState<DivisionProgramModule | 'all'>('all');
  const [preselectedBenForWelfare, setPreselectedBenForWelfare] = useState<Beneficiary | null>(null);

  const [loadingData, setLoadingData] = useState(false);
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [welfareActivities, setWelfareActivities] = useState<WelfareActivity[]>([]);
  const [divisionPrograms, setDivisionPrograms] = useState<DivisionProgramRecord[]>([]);
  const [voluntaryOrgs, setVoluntaryOrgs] = useState<VoluntaryOrg[]>([]);
  const [allSheetSettings, setAllSheetSettings] = useState<Record<string, SystemSetting>>({});
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([]);
  const [superAdmins, setSuperAdmins] = useState<SuperAdminRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  // My Profile & Password modal state
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [myPhotoInput, setMyPhotoInput] = useState('');
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore
    }
  }, [lang]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const loadWorkspaceData = useCallback(async (resolved: ResolvedIdentity) => {
    if (!resolved.isActive && !resolved.isSuperAdmin) return;
    setLoadingData(true);
    try {
      const [bens, welfare, programs, orgs, settingsMap, staff] = await Promise.all([
        listBeneficiaries(),
        listWelfareActivities(),
        listDivisionPrograms(),
        listVoluntaryOrgs(),
        listAllSheetSettings(),
        listStaffMembers(),
      ]);
      setBeneficiaries(bens);
      setWelfareActivities(welfare);
      setDivisionPrograms(programs);
      setVoluntaryOrgs(orgs);
      setAllSheetSettings(settingsMap);
      setStaffMembers(staff);

      if (resolved.isSystemAdmin || resolved.isSuperAdmin) {
        const logs = await listAuditLogs(resolved.isSuperAdmin);
        setAuditLogs(logs);
      } else {
        setAuditLogs([]);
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
      if (!currentUser.emailVerified) {
        setIdentity(null);
        return;
      }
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
        if (!firebaseUser.emailVerified) {
          setIdentity(null);
          setIsCheckingAuth(false);
          return;
        }
        try {
          await refreshIdentityAndData(firebaseUser);
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Unable to verify staff profile.';
          setAuthNotice(
            msg.startsWith('{')
              ? t(
                  lang,
                  'දත්ත පද්ධති පරීක්ෂාව අසාර්ථක විය. කරුණාකර නැවත පිවිසෙන්න.',
                  'Database access verification failed. Please sign in again.',
                  'தரவுத்தள அணுகல் சரிபார்ப்பு தோல்வியடைந்தது. மீண்டும் உள்நுழையவும்.'
                )
              : msg
          );
          setUser(null);
        } finally {
          setIsCheckingAuth(false);
        }
      } else {
        setUser(null);
        setIdentity(null);
        setBeneficiaries([]);
        setWelfareActivities([]);
        setDivisionPrograms([]);
        setVoluntaryOrgs([]);
        setAllSheetSettings({});
        setStaffMembers([]);
        setSuperAdmins([]);
        setAuditLogs([]);
        setIsCheckingAuth(false);
      }
    });
    return unsubscribe;
  }, [refreshIdentityAndData, lang]);

  const primarySheetSetting = allSheetSettings['sheet_config'] || null;

  const availableGnDivisions = useMemo(() => {
    const set = new Set<string>();
    if (Array.isArray(primarySheetSetting?.discoveredTabs)) {
      for (const tab of primarySheetSetting.discoveredTabs) {
        if (tab && tab.trim()) set.add(tab.trim());
      }
    }
    for (const b of beneficiaries) {
      if (b.gnDivision && b.gnDivision.trim()) set.add(b.gnDivision.trim());
    }
    if (set.size === 0) {
      for (const g of MATARA_GN_DIVISIONS) set.add(g);
    }
    return Array.from(set);
  }, [primarySheetSetting, beneficiaries]);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const { user: signedUser, sheetsToken } = await signInBasicGoogle();
      if (sheetsToken) setSheetsAccessToken(sheetsToken);
      setUser(signedUser);
      await refreshIdentityAndData(signedUser);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      const msg = err instanceof Error ? err.message : '';
      if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
        setAuthNotice(
          t(
            lang,
            'Google පිවිසුම් කවුළුව සම්පූර්ණ කිරීමට පෙර වැසී ඇත (Popup Closed). කරුණාකර Popups සඳහා අවසර දී නැවත උත්සාහ කරන්න.',
            'The Google sign-in popup was closed before completing sign-in. Please allow popups and try again.',
            'Google உள்நுழைவு சாளரம் முடிவதற்குள் மூடப்பட்டது. பாப்-அப்களை அனுமதித்து மீண்டும் முயற்சிக்கவும்.'
          )
        );
      } else if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
        setAuthNotice(
          t(
            lang,
            'බ්‍රවුසරය මගින් Google පිවිසුම් කවුළුව අවහිර කර ඇත (Popup Blocked). කරුණාකර Popups සඳහා අවසර ලබා දී නැවත උත්සාහ කරන්න.',
            'Your browser blocked the Google sign-in popup. Please enable popups for this site.',
            'உங்கள் உலாவி Google பாப்-அப் சாளரத்தைத் தடுத்துள்ளது.'
          )
        );
      } else if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
        setAuthNotice(
          t(
            lang,
            'මෙම Domain නාමය Firebase Authentication හි Authorized Domains වෙත එක් කර නොමැත.',
            'This domain is not yet listed in Firebase Authentication Authorized Domains.',
            'இந்த டொமைன் Firebase Authorized Domains இல் சேர்க்கப்படவில்லை.'
          )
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

  const handleEmailSignIn = async (email: string, password: string) => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const { user: signedUser } = await signInWithEmail(email, password);
      setUser(signedUser);
      await refreshIdentityAndData(signedUser);
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSendResetEmail = async (email: string) => {
    await sendResetPasswordEmail(email);
  };

  const handleReauthorizeSheets = async (preferredEmail?: string): Promise<string | null> => {
    const { sheetsToken } = await signInWithGoogleWorkspace(preferredEmail);
    if (sheetsToken) setSheetsAccessToken(sheetsToken);
    return sheetsToken;
  };

  const handleSignOut = async () => {
    await signOutUser();
    setActiveTab('dashboard');
    setShowProfileModal(false);
  };

  if (isCheckingAuth) {
    return (
      <div className="relative min-h-screen flex flex-col items-center justify-center gap-4 p-6">
        <StateEmblemWatermark />
        <SriLankaEmblem className="relative z-10 w-16 h-16 animate-pulse" />
        <p className="relative z-10 text-sm font-semibold text-emerald-950 dark:text-emerald-100 text-center">
          {APP_STRINGS.officeFull[lang]}...
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <SignedOutPortal
        onSignIn={handleSignIn}
        onEmailSignIn={handleEmailSignIn}
        onSendResetEmail={handleSendResetEmail}
        isSigningIn={isSigningIn}
        notice={authNotice}
        lang={lang}
        onSetLang={setLang}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    );
  }

  if (!user.emailVerified) {
    return (
      <UnverifiedEmailScreen
        email={user.email || ''}
        lang={lang}
        onResendVerification={sendVerificationToCurrentUser}
        onCheckVerified={async () => {
          const reloaded = await reloadCurrentUser();
          if (reloaded && reloaded.emailVerified) {
            setUser(reloaded);
            await refreshIdentityAndData(reloaded);
          } else {
            throw new Error(
              t(
                lang,
                'ඔබගේ Email තවමත් තහවුරු කර නැත. Inbox / Spam හි ඇති සබැඳිය ක්ලික් කර නැවත උත්සාහ කරන්න.',
                'Email is not verified yet. Please click the verification link in your inbox and try again.',
                'மின்னஞ்சல் இன்னும் சரிபார்க்கப்படவில்லை. உங்கள் இன்பாக்ஸில் உள்ள இணைப்பை அழுத்தவும்.'
              )
            );
          }
        }}
        onSignOut={handleSignOut}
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

  const perms =
    identity.isSuperAdmin || identity.isSystemAdmin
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

  const assignedSections: SectionId[] = identity.assignedSections;
  const isExecutiveOversight = identity.isExecutiveOversight;

  const canAccessRegistry =
    isExecutiveOversight || assignedSections.includes('01') || assignedSections.includes('02');
  const canAccessCitizenAid = canAccessRegistry;
  const canAccessAlliedPrograms =
    isExecutiveOversight ||
    assignedSections.some((s) =>
      ['03', '04', '05', '06', '07', '08', '10', '11', '12'].includes(s)
    );
  const canAccessWelfare = canAccessCitizenAid || canAccessAlliedPrograms;
  const canAccessOrgs = isExecutiveOversight || assignedSections.includes('09');
  const canAccessSheets = perms.canSyncSheets || isExecutiveOversight;
  const showAdminTab = identity.isSystemAdmin || identity.isSuperAdmin;

  const effectiveWelfareSubTab: 'citizen_aid' | 'allied_programs' =
    welfareSubTab === 'citizen_aid' && !canAccessCitizenAid && canAccessAlliedPrograms
      ? 'allied_programs'
      : welfareSubTab === 'allied_programs' && !canAccessAlliedPrograms && canAccessCitizenAid
      ? 'citizen_aid'
      : welfareSubTab;

  const navItems: [ActiveTab, string][] = [
    ['dashboard', APP_STRINGS.nav.dashboard[lang]],
    ...(canAccessRegistry ? [['registry', APP_STRINGS.nav.registry[lang]] as [ActiveTab, string]] : []),
    ...(canAccessWelfare ? [['welfare', APP_STRINGS.nav.welfare[lang]] as [ActiveTab, string]] : []),
    ...(canAccessOrgs ? [['orgs', APP_STRINGS.nav.orgs[lang]] as [ActiveTab, string]] : []),
    ...(canAccessSheets ? [['sheets', APP_STRINGS.nav.sheets[lang]] as [ActiveTab, string]] : []),
    ...(showAdminTab ? [['access', APP_STRINGS.nav.access[lang]] as [ActiveTab, string]] : []),
  ];

  const currentAvatarUrl = identity.staffProfile?.photoURL || user.photoURL || '';
  const currentRoleLabel =
    STAFF_ROLE_LABELS[identity.effectiveRole]?.[lang] || identity.staffProfile?.designation || 'Officer';
  const hasPasswordProvider = user.providerData.some((p) => p.providerId === 'password');

  const openProfileModal = () => {
    setMyPhotoInput(currentAvatarUrl);
    setCurrentPw('');
    setNewPw('');
    setConfirmPw('');
    setProfileMsg(null);
    setShowProfileModal(true);
  };

  const handleSaveMyPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identity.staffProfile) {
      setProfileMsg({
        type: 'err',
        text: t(
          lang,
          'මෙම ගිණුම Staff ලේඛනයේ නොමැති බැවින් ඡායාරූපය Google ගිණුම හරහා ස්වයංක්‍රීයව ලබාගැනේ.',
          'Bootstrap super admin uses Google profile photo automatically.',
          'முதன்மை நிர்வாகி கணக்கு Google சுயவிவரப் படத்தைப் பயன்படுத்துகிறது.'
        ),
      });
      return;
    }
    setProfileBusy(true);
    setProfileMsg(null);
    try {
      await updateOwnPhotoUrl(user.uid, myPhotoInput);
      await refreshIdentityAndData(user);
      setProfileMsg({
        type: 'ok',
        text: t(
          lang,
          'පැතිකඩ ඡායාරූපය යාවත්කාලීන කරන ලදී.',
          'Profile picture URL updated.',
          'சுயவிவரப் படம் புதுப்பிக்கப்பட்டது.'
        ),
      });
    } catch (err) {
      setProfileMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to update photo.',
      });
    } finally {
      setProfileBusy(false);
    }
  };

  const handleChangeMyPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPw.length < 6) {
      setProfileMsg({
        type: 'err',
        text: t(
          lang,
          'නව මුරපදය අවම වශයෙන් අක්ෂර 6ක් විය යුතුය.',
          'New password must be at least 6 characters.',
          'புதிய கடவுச்சொல் குறைந்தது 6 எழுத்துகள் இருக்க வேண்டும்.'
        ),
      });
      return;
    }
    if (newPw !== confirmPw) {
      setProfileMsg({
        type: 'err',
        text: t(
          lang,
          'නව මුරපද දෙක නොගැලපේ.',
          'New passwords do not match.',
          'புதிய கடவுச்சொற்கள் பொருந்தவில்லை.'
        ),
      });
      return;
    }
    setProfileBusy(true);
    setProfileMsg(null);
    try {
      const outcome = await changeCurrentUserPassword(currentPw, newPw);
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
      setProfileMsg({
        type: 'ok',
        text:
          outcome === 'linked'
            ? t(
                lang,
                'ඔබගේ ගිණුමට Email/Password පිවිසුම සාර්ථකව සම්බන්ධ කරන ලදී.',
                'Email & Password sign-in linked successfully to your account.',
                'உங்கள் கணக்கில் மின்னஞ்சல்/கடவுச்சொல் வெற்றிகரமாக இணைக்கப்பட்டது.'
              )
            : t(
                lang,
                'මුරපදය සාර්ථකව වෙනස් කරන ලදී.',
                'Password updated successfully.',
                'கடவுச்சொல் வெற்றிகரமாக மாற்றப்பட்டது.'
              ),
      });
    } catch (err) {
      setProfileMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Password update failed.',
      });
    } finally {
      setProfileBusy(false);
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col">
      <StateEmblemWatermark />

      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 glass-surface border-b border-emerald-900/12 dark:border-emerald-400/15 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
          >
            <SriLankaEmblem className="w-8 h-8 shrink-0" />
            <span className="font-display font-bold text-sm sm:text-base text-emerald-950 dark:text-emerald-50">
              {APP_STRINGS.brandShort[lang]}
            </span>
          </button>

          {/* Zone 2: Navigation Links */}
          <nav className="hidden lg:flex items-center gap-4 xl:gap-5 text-xs xl:text-sm font-medium text-emerald-900/75 dark:text-emerald-200/80">
            {navItems.map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  if (id === 'welfare') {
                    setWelfareFilterCategory('all');
                  }
                  setActiveTab(id);
                }}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  activeTab === id
                    ? 'border-emerald-800 dark:border-emerald-400 text-emerald-950 dark:text-white font-semibold'
                    : 'border-transparent hover:text-emerald-950 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Sign Out */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-900 dark:bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 dark:hover:bg-emerald-600 transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{APP_STRINGS.actions.signOut[lang]}</span>
            </button>
          </div>
        </div>

        {/* Mobile/Tablet Nav Strip */}
        <div className="flex lg:hidden items-center gap-2 overflow-x-auto px-4 pb-2.5 text-xs font-semibold">
          {navItems.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 ${
                activeTab === id
                  ? 'bg-emerald-900 dark:bg-emerald-600 text-white'
                  : 'bg-white/80 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* Workspace Context & Preferences Bar */}
      <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-5 pb-2 flex flex-wrap items-center justify-between gap-3 text-xs no-print">
        <div className="flex items-center gap-3 text-emerald-900/80 dark:text-emerald-200/85">
          {currentAvatarUrl ? (
            <img
              src={currentAvatarUrl}
              alt={identity.staffProfile?.displayName || user.displayName || 'Officer'}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-cover border border-emerald-900/15 dark:border-emerald-400/25 shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-lg bg-emerald-900/10 dark:bg-emerald-800/40 flex items-center justify-center text-emerald-800 dark:text-emerald-200 shrink-0">
              <UserCircle2 className="w-5 h-5" />
            </div>
          )}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-semibold text-emerald-950 dark:text-emerald-50">
              {APP_STRINGS.officeFull[lang]}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {identity.staffProfile?.displayName || user.displayName || user.email} ({currentRoleLabel})
            </span>
            {!isExecutiveOversight && (
              <span className="text-[11px] font-mono-tabular text-emerald-800 dark:text-emerald-300">
                [{t(lang, 'අංශ', 'Sections', 'பிரிவுகள்')}: {assignedSections.join(', ') || '—'}]
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openProfileModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/80 dark:bg-emerald-950/75 border border-emerald-900/12 dark:border-emerald-400/20 text-emerald-900 dark:text-emerald-100 font-semibold hover:bg-white dark:hover:bg-emerald-900/70 transition-colors"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>{APP_STRINGS.actions.mySecurity[lang]}</span>
          </button>

          <button
            type="button"
            onClick={() => loadWorkspaceData(identity)}
            disabled={loadingData}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/80 dark:bg-emerald-950/75 border border-emerald-900/12 dark:border-emerald-400/20 text-emerald-900 dark:text-emerald-100 font-medium hover:bg-white dark:hover:bg-emerald-900/70 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
            <span>{APP_STRINGS.actions.refresh[lang]}</span>
          </button>

          {/* 3-Language Switcher */}
          <div className="inline-flex rounded-lg bg-white/80 dark:bg-emerald-950/75 border border-emerald-900/12 dark:border-emerald-400/20 p-0.5">
            {(
              [
                ['si', 'සිංහල'],
                ['en', 'EN'],
                ['ta', 'தமிழ்'],
              ] as [AppLanguage, string][]
            ).map(([code, label]) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  lang === code
                    ? 'bg-emerald-900 dark:bg-emerald-600 text-white'
                    : 'text-emerald-900/75 dark:text-emerald-200/80 hover:text-emerald-950'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Light / Dark Mode Switch */}
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/80 dark:bg-emerald-950/75 border border-emerald-900/12 dark:border-emerald-400/20 text-emerald-900 dark:text-emerald-100 font-semibold hover:bg-white dark:hover:bg-emerald-900/70 transition-colors"
            aria-label="Toggle Light/Dark Theme"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-300" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{theme === 'dark' ? APP_STRINGS.actions.lightMode[lang] : APP_STRINGS.actions.darkMode[lang]}</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 pb-12">
        {loadingData && beneficiaries.length === 0 ? (
          <div className="glass-surface rounded-2xl p-8 space-y-4">
            <div className="h-6 w-56 rounded-lg bg-emerald-900/10 dark:bg-emerald-400/10 animate-pulse" />
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-28 rounded-2xl bg-emerald-900/8 dark:bg-emerald-400/8 animate-pulse" />
              ))}
            </div>
            <div className="h-48 rounded-2xl bg-emerald-900/6 dark:bg-emerald-400/6 animate-pulse" />
          </div>
        ) : (
          <>
            {activeTab === 'dashboard' && (
              <DashboardAnalytics
                beneficiaries={beneficiaries}
                welfareActivities={welfareActivities}
                divisionPrograms={divisionPrograms}
                voluntaryOrgs={voluntaryOrgs}
                staffMembers={staffMembers}
                allSheetSettings={allSheetSettings}
                assignedSections={assignedSections}
                isExecutiveOversight={isExecutiveOversight}
                discoveredTabsCount={primarySheetSetting?.discoveredTabs?.length || 0}
                lang={lang}
                onNavigateTab={(tab, filterCategory, programModule) => {
                  if (tab === 'registry' && !canAccessRegistry) return;
                  if (tab === 'welfare' && !canAccessWelfare) return;
                  if (tab === 'orgs' && !canAccessOrgs) return;
                  if (tab === 'sheets' && !canAccessSheets) return;

                  if (filterCategory) {
                    setWelfareFilterCategory(filterCategory);
                    setWelfareSubTab('citizen_aid');
                  }
                  if (programModule) {
                    setProgramFilterModule(programModule);
                    setWelfareSubTab('allied_programs');
                  }
                  setActiveTab(tab);
                }}
              />
            )}

            {activeTab === 'registry' && canAccessRegistry && (
              <BeneficiaryRegistry
                beneficiaries={beneficiaries}
                welfareActivities={welfareActivities}
                availableGnDivisions={availableGnDivisions}
                assignedSections={assignedSections}
                isExecutiveOversight={isExecutiveOversight}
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
                  setWelfareSubTab('citizen_aid');
                  setActiveTab('welfare');
                }}
              />
            )}

            {activeTab === 'welfare' && canAccessWelfare && (
              <div className="space-y-6">
                {canAccessCitizenAid && canAccessAlliedPrograms && (
                  <div className="glass-surface rounded-2xl p-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setWelfareSubTab('citizen_aid')}
                      className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                        effectiveWelfareSubTab === 'citizen_aid'
                          ? 'bg-emerald-900 dark:bg-emerald-600 text-white'
                          : 'text-emerald-900/75 dark:text-emerald-200 hover:bg-emerald-950/5 dark:hover:bg-emerald-900/40'
                      }`}
                    >
                      {t(
                        lang,
                        'ආබාධිත හා වැඩිහිටි ආධාර (දීමනා / උපකරණ / නිවාස / පුණරුත්තාපන)',
                        'Beneficiary Welfare (Allowances, Equipment, Housing & Rehab)',
                        'பயனாளி நலன் (உதவித்தொகை, உபகரணங்கள், வீடு & புனர்வாழ்வு)'
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setWelfareSubTab('allied_programs')}
                      className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                        effectiveWelfareSubTab === 'allied_programs'
                          ? 'bg-emerald-900 dark:bg-emerald-600 text-white'
                          : 'text-emerald-900/75 dark:text-emerald-200 hover:bg-emerald-950/5 dark:hover:bg-emerald-900/40'
                      }`}
                    >
                      {t(
                        lang,
                        'පෝෂණ (රු.45,000), පෙර පාසල්, ගුරු අභිමානි, කාන්තා, ළමා සහ ක්ෂේත්‍ර අංශ',
                        'Nutrition, Preschools, Breakfast, Guru Abhimani, Women & Child',
                        'ஊட்டச்சத்து, முன்பள்ளி, காலை உணவு, குரு அபிமானி, மகளிர் & சிறுவர்'
                      )}
                    </button>
                  </div>
                )}

                {effectiveWelfareSubTab === 'citizen_aid' && canAccessCitizenAid ? (
                  <WelfareActivities
                    beneficiaries={beneficiaries}
                    welfareActivities={welfareActivities}
                    lang={lang}
                    canManageWelfare={perms.canManageWelfare}
                    canDelete={perms.canDelete}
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
                ) : (
                  <DivisionProgramsHub
                    records={divisionPrograms}
                    availableGnDivisions={availableGnDivisions}
                    assignedSections={assignedSections}
                    isExecutiveOversight={isExecutiveOversight}
                    lang={lang}
                    canManage={perms.canManageWelfare}
                    canEdit={perms.canEdit}
                    canDelete={perms.canDelete}
                    canExport={perms.canExport}
                    initialModule={programFilterModule}
                    onCreate={async (input: DivisionProgramInput) => {
                      const id = await createDivisionProgram(input, user);
                      await logAuditAction({
                        user,
                        identity,
                        action: 'CREATE_PROGRAM_RECORD',
                        targetType: 'division_programs',
                        targetId: id,
                        details: `${input.programModule}: ${input.beneficiaryOrEntityName} (${input.referenceNo})`,
                      });
                      await loadWorkspaceData(identity);
                    }}
                    onUpdate={async (id, input) => {
                      await updateDivisionProgram(id, input);
                      await logAuditAction({
                        user,
                        identity,
                        action: 'UPDATE_PROGRAM_RECORD',
                        targetType: 'division_programs',
                        targetId: id,
                        details: `Updated division program record ${id}`,
                      });
                      await loadWorkspaceData(identity);
                    }}
                    onDelete={async (rec) => {
                      await deleteDivisionProgram(rec.id);
                      await logAuditAction({
                        user,
                        identity,
                        action: 'DELETE_PROGRAM_RECORD',
                        targetType: 'division_programs',
                        targetId: rec.id,
                        details: `Deleted ${rec.beneficiaryOrEntityName} (${rec.referenceNo})`,
                      });
                      await loadWorkspaceData(identity);
                    }}
                  />
                )}
              </div>
            )}

            {activeTab === 'orgs' && canAccessOrgs && (
              <VoluntaryOrgsPanel
                orgs={voluntaryOrgs}
                availableGnDivisions={availableGnDivisions}
                lang={lang}
                canManage={perms.canManageWelfare}
                canEdit={perms.canEdit}
                canDelete={perms.canDelete}
                canExport={perms.canExport}
                onCreate={async (input: VoluntaryOrgInput) => {
                  const id = await createVoluntaryOrg(input, user);
                  await logAuditAction({
                    user,
                    identity,
                    action: 'CREATE_VOLUNTARY_ORG',
                    targetType: 'voluntary_orgs',
                    targetId: id,
                    details: `Registered NGO ${input.orgName} (${input.regNo})`,
                  });
                  await loadWorkspaceData(identity);
                }}
                onUpdate={async (id, input) => {
                  await updateVoluntaryOrg(id, input);
                  await logAuditAction({
                    user,
                    identity,
                    action: 'UPDATE_VOLUNTARY_ORG',
                    targetType: 'voluntary_orgs',
                    targetId: id,
                    details: `Updated NGO ${id}`,
                  });
                  await loadWorkspaceData(identity);
                }}
                onDelete={async (org) => {
                  await deleteVoluntaryOrg(org.id);
                  await logAuditAction({
                    user,
                    identity,
                    action: 'DELETE_VOLUNTARY_ORG',
                    targetType: 'voluntary_orgs',
                    targetId: org.id,
                    details: `Deleted NGO ${org.orgName} (${org.regNo})`,
                  });
                  await loadWorkspaceData(identity);
                }}
              />
            )}

            {activeTab === 'sheets' && canAccessSheets && (
              <SheetsAndServerlessHub
                beneficiaries={beneficiaries}
                allSheetSettings={allSheetSettings}
                assignedSections={assignedSections}
                isExecutiveOversight={isExecutiveOversight}
                lang={lang}
                canSyncSheets={perms.canSyncSheets}
                onReauthorizeSheets={(preferredEmail) => handleReauthorizeSheets(preferredEmail)}
                onSaveSetting={async (setting, docId) => {
                  await saveSheetSetting(setting, user, docId || 'sheet_config');
                  await logAuditAction({
                    user,
                    identity,
                    action: 'UPDATE_SHEET_SETTING',
                    targetType: 'system_settings',
                    targetId: docId || 'sheet_config',
                    details: `Saved Google Sheet config (${setting.spreadsheetId}) for ${docId || 'sheet_config'}`,
                  });
                  await loadWorkspaceData(identity);
                }}
                onImportRows={async (rows, sourceLabel) => {
                  const result = await batchImportBeneficiaries(rows, user, beneficiaries);
                  await logAuditAction({
                    user,
                    identity,
                    action: 'IMPORT_GOOGLE_SHEET',
                    targetType: 'beneficiaries',
                    targetId: 'batch_import',
                    details: `Imported ${result.imported} rows (skipped ${result.skippedDuplicates} duplicates) from ${sourceLabel}`,
                  });
                  await loadWorkspaceData(identity);
                  return result;
                }}
                onImportSectionPrograms={async (rows, sourceLabel) => {
                  let imported = 0;
                  for (const row of rows) {
                    await createDivisionProgram(row, user);
                    imported++;
                  }
                  await logAuditAction({
                    user,
                    identity,
                    action: 'IMPORT_SECTION_PROGRAMS_SHEET',
                    targetType: 'division_programs',
                    targetId: 'batch_import',
                    details: `Imported ${imported} section records from ${sourceLabel}`,
                  });
                  await loadWorkspaceData(identity);
                  return { imported };
                }}
                onImportSectionOrgs={async (rows, sourceLabel) => {
                  let imported = 0;
                  for (const row of rows) {
                    await createVoluntaryOrg(row, user);
                    imported++;
                  }
                  await logAuditAction({
                    user,
                    identity,
                    action: 'IMPORT_SECTION_ORGS_SHEET',
                    targetType: 'voluntary_orgs',
                    targetId: 'batch_import',
                    details: `Imported ${imported} voluntary org records from ${sourceLabel}`,
                  });
                  await loadWorkspaceData(identity);
                  return { imported };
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
                    details: `Updated permissions/sections (${JSON.stringify(updates)})`,
                  });
                  await loadWorkspaceData(identity);
                }}
                onProvisionOfficer={async (params) => {
                  const created = await createStaffEmailAccount(
                    params.email,
                    params.tempPassword,
                    params.displayName
                  );
                  await createStaffProfileByAdmin({
                    uid: created.uid,
                    email: created.email,
                    displayName: params.displayName,
                    designation: params.designation,
                    photoURL: params.photoURL,
                    role: params.role,
                    assignedSections: params.assignedSections,
                  });
                  await logAuditAction({
                    user,
                    identity,
                    action: 'PROVISION_STAFF_ACCOUNT',
                    targetType: 'staff',
                    targetId: created.uid,
                    details: `Provisioned officer ${created.email} (${params.role}, sections: ${params.assignedSections.join(',')})`,
                  });
                  await loadWorkspaceData(identity);
                }}
                onSendPasswordReset={async (staff) => {
                  await sendResetPasswordEmail(staff.email);
                  await logAuditAction({
                    user,
                    identity,
                    action: 'SEND_PASSWORD_RESET',
                    targetType: 'staff',
                    targetId: staff.uid,
                    details: `Sent password reset email to ${staff.email}`,
                  });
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

      {/* My Profile & Password Modal */}
      {showProfileModal && (
        <div className="fixed inset-0 z-50 bg-emerald-950/45 backdrop-blur-sm flex items-center justify-center p-4 no-print">
          <div className="glass-surface max-w-lg w-full rounded-2xl p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-emerald-900/10 dark:border-emerald-400/15 pb-3">
              <div className="flex items-center gap-2.5">
                <KeyRound className="w-5 h-5 text-emerald-700 dark:text-emerald-300" />
                <h3 className="font-bold text-base text-emerald-950 dark:text-emerald-50">
                  {t(
                    lang,
                    'මගේ පැතිකඩ සහ මුරපද සැකසුම්',
                    'My Profile & Password Security',
                    'எனது சுயவிவரம் மற்றும் கடவுச்சொல்'
                  )}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                className="p-1.5 rounded-lg hover:bg-emerald-900/10 text-emerald-900 dark:text-emerald-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {profileMsg && (
              <div
                className={`rounded-xl px-4 py-2.5 text-xs ${
                  profileMsg.type === 'ok'
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-700 text-emerald-900 dark:text-emerald-100'
                    : 'bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-700 text-rose-900 dark:text-rose-200'
                }`}
              >
                {profileMsg.text}
              </div>
            )}

            {/* Profile Photo Section */}
            <form onSubmit={handleSaveMyPhoto} className="space-y-3">
              <div className="flex items-center gap-3">
                {myPhotoInput ? (
                  <img
                    src={myPhotoInput}
                    alt="Avatar Preview"
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-xl object-cover border border-emerald-900/15"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-emerald-900/10 dark:bg-emerald-800/40 flex items-center justify-center text-emerald-800 dark:text-emerald-200">
                    <Camera className="w-5 h-5" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-bold text-emerald-950 dark:text-emerald-50 truncate">
                    {identity.staffProfile?.displayName || user.displayName || user.email}
                  </p>
                  <p className="text-[11px] text-emerald-900/70 dark:text-emerald-200/75 truncate">
                    {identity.staffProfile?.designation || currentRoleLabel} · {user.email}
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-emerald-900/80 dark:text-emerald-200 mb-1">
                  {t(lang, 'පැතිකඩ ඡායාරූප URL (Profile Picture URL)', 'Profile Picture URL', 'சுயவிவரப் பட URL')}
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={myPhotoInput}
                    onChange={(e) => setMyPhotoInput(e.target.value)}
                    placeholder="https://..."
                    className="flex-1 px-3 py-2 rounded-xl border border-emerald-900/15 dark:border-emerald-400/20 bg-white dark:bg-emerald-950/80 text-xs text-emerald-950 dark:text-emerald-50"
                  />
                  <button
                    type="submit"
                    disabled={profileBusy}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-emerald-900 dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-800"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{APP_STRINGS.actions.save[lang]}</span>
                  </button>
                </div>
              </div>
            </form>

            {/* Change / Link Password Section */}
            <form
              onSubmit={handleChangeMyPassword}
              className="space-y-3 pt-4 border-t border-emerald-900/10 dark:border-emerald-400/15"
            >
              <p className="text-xs font-bold text-emerald-950 dark:text-emerald-50">
                {hasPasswordProvider
                  ? t(lang, 'මුරපදය වෙනස් කරන්න (Change Password)', 'Change Your Password', 'கடவுச்சொல்லை மாற்றவும்')
                  : t(
                      lang,
                      'Google ගිණුමට මුරපදයක් සම්බන්ධ කරන්න (Link Email Password)',
                      'Set a Password for Email Sign-In',
                      'மின்னஞ்சல் உள்நுழைவுக்கு கடவுச்சொல் அமைக்கவும்'
                    )}
              </p>

              {hasPasswordProvider && (
                <div>
                  <label className="block text-[11px] font-semibold text-emerald-900/80 dark:text-emerald-200 mb-1">
                    {t(lang, 'වත්මන් මුරපදය', 'Current Password', 'தற்போதைய கடவுச்சொல்')}
                  </label>
                  <input
                    type="password"
                    required
                    value={currentPw}
                    onChange={(e) => setCurrentPw(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-emerald-900/15 dark:border-emerald-400/20 bg-white dark:bg-emerald-950/80 text-xs text-emerald-950 dark:text-emerald-50"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-emerald-900/80 dark:text-emerald-200 mb-1">
                    {t(lang, 'නව මුරපදය (අවම අක්ෂර 6)', 'New Password (min 6 chars)', 'புதிய கடவுச்சொல்')}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-emerald-900/15 dark:border-emerald-400/20 bg-white dark:bg-emerald-950/80 text-xs text-emerald-950 dark:text-emerald-50"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-emerald-900/80 dark:text-emerald-200 mb-1">
                    {t(lang, 'නව මුරපදය තහවුරු කරන්න', 'Confirm New Password', 'கடவுச்சொல்லை உறுதி செய்க')}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPw}
                    onChange={(e) => setConfirmPw(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-emerald-900/15 dark:border-emerald-400/20 bg-white dark:bg-emerald-950/80 text-xs text-emerald-950 dark:text-emerald-50"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowProfileModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-900/5 dark:bg-emerald-900/40 text-emerald-900 dark:text-emerald-100"
                >
                  {APP_STRINGS.actions.cancel[lang]}
                </button>
                <button
                  type="submit"
                  disabled={profileBusy}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-900 dark:bg-emerald-600 text-white hover:bg-emerald-800 transition-colors"
                >
                  {hasPasswordProvider
                    ? t(lang, 'මුරපදය යාවත්කාලීන කරන්න', 'Update Password', 'கடவுச்சொல்லைப் புதுப்பிக்கவும்')
                    : t(lang, 'මුරපදය සුරකින්න', 'Save Password', 'கடவுச்சொல்லைச் சேமிக்கவும்')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <footer className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 border-t border-emerald-900/10 dark:border-emerald-400/15 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900/65 dark:text-emerald-200/65 no-print">
        <span>{APP_STRINGS.officeFull[lang]}</span>
        <span>
          {t(
            lang,
            'සමාජ සේවා අංශ 12 කළමනාකරණ සහ දත්ත විශ්ලේෂණ පද්ධතිය',
            '12-Section Social Services Management & Analytics Registry',
            '12 பிரிவுகள் சமூக சேவை முகாமைத்துவ மற்றும் பகுப்பாய்வு தளம்'
          )}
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
