import React, { useState } from 'react';
import {
  Clock,
  FileSpreadsheet,
  KeyRound,
  MailCheck,
  Moon,
  QrCode,
  ShieldCheck,
  Sun,
  Users,
} from 'lucide-react';
import { AppLanguage, StaffMember, ThemeMode } from '../types';
import { APP_STRINGS, t } from '../utils/i18n';
import { SriLankaEmblem, StateEmblemWatermark } from './SriLankaEmblem';

interface SignedOutPortalProps {
  onSignIn: () => void;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onSendResetEmail: (email: string) => Promise<void>;
  isSigningIn: boolean;
  notice: string | null;
  lang: AppLanguage;
  onSetLang: (lang: AppLanguage) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export const SignedOutPortal: React.FC<SignedOutPortalProps> = ({
  onSignIn,
  onEmailSignIn,
  onSendResetEmail,
  isSigningIn,
  notice,
  lang,
  onSetLang,
  theme,
  onToggleTheme,
}) => {
  const [authMode, setAuthMode] = useState<'google' | 'email' | 'reset'>('google');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localMsg, setLocalMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busyEmail, setBusyEmail] = useState(false);

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setBusyEmail(true);
    setLocalMsg(null);
    try {
      await onEmailSignIn(email.trim(), password);
    } catch (err) {
      setLocalMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Email sign-in failed.',
      });
    } finally {
      setBusyEmail(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setBusyEmail(true);
    setLocalMsg(null);
    try {
      await onSendResetEmail(email.trim());
      setLocalMsg({
        type: 'ok',
        text: t(
          lang,
          `${email.trim()} වෙත මුරපදය වෙනස් කිරීමේ සබැඳිය (Password Reset Link) යවන ලදී.`,
          `Password reset link sent to ${email.trim()}. Check your inbox.`,
          `${email.trim()} என்ற மின்னஞ்சலுக்கு கடவுச்சொல் மீட்டமைப்பு இணைப்பு அனுப்பப்பட்டது.`
        ),
      });
    } catch (err) {
      setLocalMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not send password reset email.',
      });
    } finally {
      setBusyEmail(false);
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col justify-between p-6 md:p-10">
      <StateEmblemWatermark />

      {/* Top Bar */}
      <div className="relative z-10 max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <SriLankaEmblem className="w-10 h-10 shrink-0" />
          <span className="font-display font-bold text-emerald-950 dark:text-emerald-50 text-base md:text-lg">
            {APP_STRINGS.dsShort[lang]}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center rounded-xl bg-white/80 dark:bg-emerald-950/75 border border-emerald-900/15 dark:border-emerald-700/40 p-1 text-xs font-semibold">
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
                onClick={() => onSetLang(code)}
                className={`px-2.5 py-1 rounded-lg transition-colors ${
                  lang === code
                    ? 'bg-emerald-900 text-white dark:bg-emerald-600'
                    : 'text-emerald-900/75 dark:text-emerald-200/80 hover:text-emerald-950 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/80 dark:bg-emerald-950/75 border border-emerald-900/15 dark:border-emerald-700/40 text-xs font-semibold text-emerald-900 dark:text-emerald-100 hover:bg-white dark:hover:bg-emerald-900/60 transition-colors"
            title="Toggle Light / Dark Mode"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4" />}
            <span className="hidden sm:inline">
              {theme === 'dark' ? APP_STRINGS.actions.lightMode[lang] : APP_STRINGS.actions.darkMode[lang]}
            </span>
          </button>
        </div>
      </div>

      {/* Main Split Portal */}
      <main className="relative z-10 max-w-5xl w-full mx-auto my-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <section className="lg:col-span-7 glass-royal rounded-3xl p-8 md:p-10 text-white flex flex-col justify-between gap-8">
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <SriLankaEmblem className="w-16 h-16 shrink-0" />
              <div>
                <p className="text-xs font-medium text-emerald-200 tracking-wide">
                  {APP_STRINGS.republic[lang]}
                </p>
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-balance mt-1">
                  {t(
                    lang,
                    'සමාජ සේවා අංශය — අංශ 12 කළමනාකරණ පද්ධතිය',
                    'Social Services Division — 12-Section Portal',
                    'சமூக சேவைப் பிரிவு — 12 பிரிவுகள் தளம்'
                  )}
                </h1>
              </div>
            </div>

            <p className="text-sm md:text-base text-emerald-100/90 leading-relaxed max-w-2xl">
              {t(
                lang,
                'මාතර කඩවත්සතර ප්‍රාදේශීය ලේකම් කාර්යාලයේ සමාජ සේවා අංශ 12 සඳහා විෂය නිලධාරීන්, අංශ ප්‍රධානීන් සහ ප්‍රාදේශීය ලේකම් අධීක්ෂණය යටතේ දත්ත, විශ්ලේෂණ, QR හැඳුනුම්පත් සහ Google Sheets සම්බන්ධ කරන නිල පද්ධතියයි.',
                'Official digital platform for all 12 Social Service sections of Matara Kadawathsathara DS with subject-officer access, executive oversight, QR IDs, analytics dashboards, and multi-sheet sync.',
                'மாத்தறை கடவத் சதர பிரதேச செயலகத்தின் 12 சமூக சேவைப் பிரிவுகளுக்கான விடய உத்தியோகத்தர் அணுகல், பகுப்பாய்வு, QR அடையாள அட்டைகள் மற்றும் Google Sheets இணைப்பு தளம்.'
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-emerald-50/90">
            <div className="rounded-xl bg-white/10 border border-white/15 p-4 space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-white">
                <Users className="w-4 h-4 text-emerald-300" />
                <span>
                  {t(lang, 'අංශ 12 විශ්ලේෂණ හා නිලධාරීන්', '12-Section Access & Officers', '12 பிரிவுகள் & உத்தியோகத்தர்கள்')}
                </span>
              </div>
              <p className="text-emerald-100/80">
                {t(
                  lang,
                  'එක් එක් අංශයට විෂය නිලධාරීන් පත් කිරීම හා ප්‍රාදේශීය ලේකම් අධීක්ෂණය.',
                  'Per-section Subject Officers, Section Heads, and Divisional Secretary full oversight.',
                  'ஒவ்வொரு பிரிவிற்கும் விடய உத்தியோகத்தர்கள் மற்றும் பிரதேச செயலாளர் கண்காணிப்பு.'
                )}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/15 p-4 space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-white">
                <FileSpreadsheet className="w-4 h-4 text-emerald-300" />
                <span>
                  {t(lang, 'Google Sheets (වසම් 66 + අංශ 12)', 'Google Sheets (66 GN + Sections)', 'Google Sheets (66 பிரிவுகள்)')}
                </span>
              </div>
              <p className="text-emerald-100/80">
                {t(
                  lang,
                  'වසම් 66 ටැබ් සහ අනෙකුත් අංශ සඳහා matarasocialservice@gmail වෙතින් Sheets සම්බන්ධතාව.',
                  '66 GN division tabs plus per-section spreadsheets via matarasocialservice@gmail.com.',
                  '66 கிராம சேவகர் பிரிவுகள் மற்றும் பிரிவு வாரியான Google Sheets இணைப்பு.'
                )}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/15 p-4 space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-white">
                <QrCode className="w-4 h-4 text-emerald-300" />
                <span>{t(lang, 'QR හැඳුනුම්පත් පද්ධතිය', 'Manual & Printable QR ID', 'QR அடையாள அட்டை')}</span>
              </div>
              <p className="text-emerald-100/80">
                {t(
                  lang,
                  'NIC මගින් උපන් දිනය ස්වයංක්‍රීයව ගණනය සහ QR හැඳුනුම්පත් මුද්‍රණය.',
                  'Auto NIC parsing with manual QR entry and printable ID cards.',
                  'NIC மூலம் பிறந்த தேதி கணக்கீடு மற்றும் QR அடையாள அட்டை அச்சிடல்.'
                )}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/15 p-4 space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-white">
                <ShieldCheck className="w-4 h-4 text-emerald-300" />
                <span>{t(lang, 'භාෂා 3 සහ දිවා/රාත්‍රී තේමා', 'Trilingual & Dark/Light Mode', 'மும்மொழி & இரவு/பகல்')}</span>
              </div>
              <p className="text-emerald-100/80">
                {t(
                  lang,
                  'සිංහල, English, தமிழ் භාෂා 3න්ම සහ Dark/Light තේමා පහසුකම්.',
                  'Full support for Sinhala, English, Tamil and Light/Dark workspace modes.',
                  'சிங்களம், ஆங்கிலம், தமிழ் மற்றும் இரவு/பகல் தீம் ஆதரவு.'
                )}
              </p>
            </div>
          </div>
        </section>

        <section className="lg:col-span-5 glass-surface rounded-3xl p-8 md:p-9 flex flex-col justify-center space-y-5">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              {t(lang, 'නිලධාරී පිවිසුම', 'Authorized Staff Sign-In', 'அங்கீகரிக்கப்பட்ட உத்தியோகத்தர் நுழைவு')}
            </p>
            <h2 className="text-2xl font-bold text-emerald-950 dark:text-emerald-50">
              {t(lang, 'පද්ධතියට පිවිසෙන්න', 'Sign In to Workspace', 'பணியிடத்தில் உள்நுழையவும்')}
            </h2>
            <p className="text-xs text-emerald-900/75 dark:text-emerald-200/80 leading-relaxed">
              {t(
                lang,
                'Google ගිණුමෙන් හෝ System Admin ලබා දුන් Email සහ මුරපදයෙන් පිවිසෙන්න.',
                'Sign in using Google or your System Admin provisioned Email & Password.',
                'Google கணக்கு அல்லது கணினி நிர்வாகி வழங்கிய மின்னஞ்சல்/கடவுச்சொல் மூலம் உள்நுழையவும்.'
              )}
            </p>
          </div>

          {/* Sign-In Method Switcher */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-emerald-950/6 dark:bg-emerald-900/40 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setAuthMode('google');
                setLocalMsg(null);
              }}
              className={`py-2 rounded-lg transition-colors ${
                authMode === 'google'
                  ? 'bg-emerald-900 text-white dark:bg-emerald-600'
                  : 'text-emerald-900/75 dark:text-emerald-200/80'
              }`}
            >
              Google
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('email');
                setLocalMsg(null);
              }}
              className={`py-2 rounded-lg transition-colors ${
                authMode === 'email'
                  ? 'bg-emerald-900 text-white dark:bg-emerald-600'
                  : 'text-emerald-900/75 dark:text-emerald-200/80'
              }`}
            >
              {t(lang, 'Email / මුරපදය', 'Email & Pass', 'மின்னஞ்சல்')}
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('reset');
                setLocalMsg(null);
              }}
              className={`py-2 rounded-lg transition-colors ${
                authMode === 'reset'
                  ? 'bg-emerald-900 text-white dark:bg-emerald-600'
                  : 'text-emerald-900/75 dark:text-emerald-200/80'
              }`}
            >
              {t(lang, 'මුරපද යළි සැකසුම', 'Reset Pass', 'மீட்டமைப்பு')}
            </button>
          </div>

          {(notice || localMsg) && (
            <div
              className={`rounded-xl px-4 py-3 text-xs leading-relaxed space-y-1.5 border ${
                localMsg?.type === 'ok'
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-700 text-emerald-900 dark:text-emerald-100'
                  : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
              }`}
            >
              <p>{localMsg?.text || notice}</p>
              {notice && (
                <a
                  href={typeof window !== 'undefined' ? window.location.href : '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block font-semibold text-emerald-900 dark:text-emerald-200 underline"
                >
                  {t(
                    lang,
                    'නව Tab එකක App එක විවෘත කර පිවිසෙන්න →',
                    'Open app in a new browser tab to sign in →',
                    'புதிய தாவலில் திறந்து உள்நுழையவும் →'
                  )}
                </a>
              )}
            </div>
          )}

          {authMode === 'google' && (
            <div className="pt-1 space-y-3">
              <button
                type="button"
                onClick={onSignIn}
                disabled={isSigningIn}
                className="gsi-material-button w-full"
              >
                <div className="gsi-material-button-icon">
                  <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                  </svg>
                </div>
                <span>
                  {isSigningIn
                    ? t(lang, 'පිවිසෙමින් පවතී...', 'Signing in...', 'உள்நுழைகிறது...')
                    : 'Sign in with Google'}
                </span>
              </button>
              <div className="text-center">
                <a
                  href={typeof window !== 'undefined' ? window.location.href : '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-medium text-emerald-800 dark:text-emerald-300 hover:underline"
                >
                  {t(
                    lang,
                    'Preview තුළ popup අවහිර වන්නේ නම් නව Tab එකක විවෘත කරන්න ↗',
                    'Popup blocked in preview? Open in a new browser tab ↗',
                    'முன்னோட்டத்தில் பாப்-அப் தடுக்கப்பட்டதா? புதிய தாவலில் திறக்கவும் ↗'
                  )}
                </a>
              </div>
            </div>
          )}

          {authMode === 'email' && (
            <form onSubmit={handleEmailSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-emerald-950 dark:text-emerald-100 mb-1">
                  {t(lang, 'නිලධාරී Email ලිපිනය', 'Officer Email', 'உத்தியோகத்தர் மின்னஞ்சல்')}
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="officer@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/90 dark:bg-emerald-950/70 border border-emerald-900/15 dark:border-emerald-700/50 text-sm text-emerald-950 dark:text-emerald-50"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-emerald-950 dark:text-emerald-100 mb-1">
                  {t(lang, 'මුරපදය (Password)', 'Password', 'கடவுச்சொல்')}
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/90 dark:bg-emerald-950/70 border border-emerald-900/15 dark:border-emerald-700/50 text-sm text-emerald-950 dark:text-emerald-50"
                />
              </div>
              <button
                type="submit"
                disabled={busyEmail}
                className="w-full py-2.5 rounded-xl bg-emerald-900 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
              >
                <KeyRound className="w-4 h-4" />
                <span>
                  {busyEmail
                    ? t(lang, 'පිවිසෙමින්...', 'Signing in...', 'உள்நுழைகிறது...')
                    : t(lang, 'Email සහ මුරපදයෙන් පිවිසෙන්න', 'Sign In with Email', 'மின்னஞ்சல் மூலம் உள்நுழையவும்')}
                </span>
              </button>
            </form>
          )}

          {authMode === 'reset' && (
            <form onSubmit={handleResetSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-emerald-950 dark:text-emerald-100 mb-1">
                  {t(lang, 'ඔබගේ Email ලිපිනය', 'Account Email', 'கணக்கு மின்னஞ்சல்')}
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="officer@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/90 dark:bg-emerald-950/70 border border-emerald-900/15 dark:border-emerald-700/50 text-sm text-emerald-950 dark:text-emerald-50"
                />
              </div>
              <button
                type="submit"
                disabled={busyEmail}
                className="w-full py-2.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold transition-colors disabled:opacity-60"
              >
                {busyEmail
                  ? t(lang, 'යවමින්...', 'Sending...', 'அனுப்புகிறது...')
                  : t(lang, 'Password Reset Email යවන්න', 'Send Password Reset Email', 'கடவுச்சொல் மீட்டமைப்பு மின்னஞ்சல் அனுப்பு')}
              </button>
            </form>
          )}

          <div className="pt-3 border-t border-emerald-900/10 dark:border-emerald-700/35 text-xs text-emerald-900/65 dark:text-emerald-200/75 space-y-1">
            <p>
              {t(
                lang,
                '• නව නිලධාරීන් සඳහා System Admin විසින් අංශ සහ අවසර අනුමත කළ යුතුය.',
                '• New officers require System Admin approval and section assignment.',
                '• புதிய உத்தியோகத்தர்களுக்கு கணினி நிர்வாகியின் அனுமதி மற்றும் பிரிவு ஒதுக்கீடு தேவை.'
              )}
            </p>
            <p>
              {t(
                lang,
                '• ප්‍රාදේශීය ලේකම් සහ සහකාර ප්‍රාදේශීය ලේකම් සඳහා අංශ 12ම විවෘත වේ.',
                '• Divisional Secretary & Asst. DS receive full oversight of all 12 sections.',
                '• பிரதேச செயலாளர் மற்றும் உதவிப் பிரதேச செயலாளர் 12 பிரிவுகளையும் பார்க்கலாம்.'
              )}
            </p>
          </div>
        </section>
      </main>

      <footer className="relative z-10 max-w-6xl w-full mx-auto text-center text-xs text-emerald-900/60 dark:text-emerald-200/60">
        {APP_STRINGS.officeFull[lang]}
      </footer>
    </div>
  );
};

interface PendingAccessScreenProps {
  staffProfile: StaffMember | null;
  lang: AppLanguage;
  onSignOut: () => void;
  onRefresh: () => void;
  onSwitchAccount: () => void;
  switchBusy?: boolean;
  switchNotice?: string | null;
}

export const PendingAccessScreen: React.FC<PendingAccessScreenProps> = ({
  staffProfile,
  lang,
  onSignOut,
  onRefresh,
  onSwitchAccount,
  switchBusy = false,
  switchNotice = null,
}) => {
  const isSuspended = staffProfile?.status === 'suspended';

  return (
    <div className="relative min-h-screen flex items-center justify-center p-6">
      <StateEmblemWatermark />
      <div className="relative z-10 glass-surface max-w-lg w-full rounded-3xl p-8 text-center space-y-6">
        <div className="flex justify-center">
          <SriLankaEmblem className="w-16 h-16" />
        </div>
        <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 flex items-center justify-center mx-auto">
          <Clock className="w-6 h-6" />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-bold text-emerald-950 dark:text-emerald-50">
            {isSuspended
              ? t(lang, 'ගිණුම තාවකාලිකව අත්හිටුවා ඇත', 'Account Suspended', 'கணக்கு இடைநிறுத்தப்பட்டது')
              : t(lang, 'ප්‍රවේශ අනුමැතිය අපේක්ෂාවෙන්', 'Pending Administrator Approval', 'நிர்வாகி அனுமதிக்கு காத்திருக்கிறது')}
          </h2>
          <p className="text-sm text-emerald-900/75 dark:text-emerald-200/80 leading-relaxed">
            {isSuspended
              ? t(
                  lang,
                  'ඔබගේ නිලධාරී ප්‍රවේශය පරිපාලක විසින් අත්හිටුවා ඇත. කරුණාකර සමාජ සේවා අංශයේ System Admin අමතන්න.',
                  'Your officer access has been suspended. Please contact the Social Services Division System Administrator.',
                  'உங்கள் அணுகல் இடைநிறுத்தப்பட்டுள்ளது. கணினி நிர்வாகியைத் தொடர்பு கொள்ளவும்.'
                )
              : t(
                  lang,
                  `ඔබ දැනට පිවිසී සිටින්නේ (${staffProfile?.email || ''}) ගිණුමෙනි. පද්ධතියට පිවිසීමට පෙර System Admin විසින් මෙම ගිණුම Active කර අදාළ අංශ ලබාදිය යුතුය.`,
                  `Signed in as (${staffProfile?.email || ''}). A System Admin must activate this account and assign your section(s) in Access Control first.`,
                  `(${staffProfile?.email || ''}) கணக்கில் உள்நுழைந்துள்ளீர்கள். கணினி நிர்வாகி இந்தக் கணக்கை செயல்படுத்தி பிரிவுகளை ஒதுக்க வேண்டும்.`
                )}
          </p>
        </div>

        {switchNotice && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 px-4 py-2.5 text-xs text-rose-800 dark:text-rose-200">
            {switchNotice}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={switchBusy}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-900 dark:bg-emerald-700 text-white hover:bg-emerald-800 transition-colors"
          >
            {t(lang, 'තත්ත්වය පරීක්ෂා කරන්න', 'Check Approval Status', 'நிலையைச் சரிபார்க்கவும்')}
          </button>
          <button
            type="button"
            onClick={onSwitchAccount}
            disabled={switchBusy}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-950 dark:text-emerald-100 border border-emerald-300 dark:border-emerald-700 hover:bg-emerald-200 dark:hover:bg-emerald-800/70 transition-colors"
          >
            {switchBusy
              ? t(lang, 'මාරු වෙමින්...', 'Switching...', 'மாறுகிறது...')
              : t(lang, 'වෙනත් ගිණුමකින් පිවිසෙන්න', 'Switch Google Account', 'கணக்கை மாற்றுக')}
          </button>
          <button
            type="button"
            onClick={onSignOut}
            disabled={switchBusy}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-emerald-900 dark:text-emerald-100 bg-emerald-900/5 dark:bg-emerald-900/40 hover:bg-emerald-900/10 transition-colors"
          >
            {APP_STRINGS.actions.signOut[lang]}
          </button>
        </div>
      </div>
    </div>
  );
};

interface UnverifiedEmailScreenProps {
  email: string;
  lang: AppLanguage;
  onResendVerification: () => Promise<void>;
  onCheckVerified: () => Promise<void>;
  onSignOut: () => void;
}

export const UnverifiedEmailScreen: React.FC<UnverifiedEmailScreenProps> = ({
  email,
  lang,
  onResendVerification,
  onCheckVerified,
  onSignOut,
}) => {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const handleResend = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await onResendVerification();
      setMsg(
        t(
          lang,
          'තහවුරු කිරීමේ Email පණිවිඩය නැවත යවන ලදී. කරුණාකර Inbox / Spam පරීක්ෂා කරන්න.',
          'Verification email sent! Please check your inbox or spam folder.',
          'சரிபார்ப்பு மின்னஞ்சல் அனுப்பப்பட்டது!'
        )
      );
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed to send verification email.');
    } finally {
      setBusy(false);
    }
  };

  const handleCheck = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await onCheckVerified();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Could not verify status.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center p-6">
      <StateEmblemWatermark />
      <div className="relative z-10 glass-surface max-w-lg w-full rounded-3xl p-8 text-center space-y-6">
        <div className="flex justify-center">
          <SriLankaEmblem className="w-16 h-16" />
        </div>
        <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 flex items-center justify-center mx-auto">
          <MailCheck className="w-6 h-6" />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-bold text-emerald-950 dark:text-emerald-50">
            {t(lang, 'ඔබගේ Email ගිණුම තහවුරු කරන්න', 'Verify Your Email Address', 'மின்னஞ்சலைச் சரிபார்க்கவும்')}
          </h2>
          <p className="text-sm text-emerald-900/75 dark:text-emerald-200/80 leading-relaxed">
            {t(
              lang,
              `දත්ත ආරක්ෂාව සඳහා (${email}) වෙත ලැබී ඇති Email තහවුරු කිරීමේ සබැඳිය ක්ලික් කර, ඉන්පසු පහත "තහවුරු කළ බව පරීක්ෂා කරන්න" බොත්තම ඔබන්න.`,
              `For database security, please click the verification link sent to (${email}), then click "I Verified My Email" below.`,
              `பாதுகாப்பிற்காக (${email}) க்கு அனுப்பப்பட்ட சரிபார்ப்பு இணைப்பை அழுத்தி, கீழே உள்ள பொத்தானை அழுத்தவும்.`
            )}
          </p>
        </div>

        {msg && (
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-700 px-4 py-2.5 text-xs text-emerald-900 dark:text-emerald-100">
            {msg}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={handleCheck}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-900 dark:bg-emerald-600 text-white hover:bg-emerald-800 transition-colors"
          >
            {t(lang, 'තහවුරු කළ බව පරීක්ෂා කරන්න', 'I Verified My Email', 'சரிபார்த்ததை உறுதி செய்')}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleResend}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-950 dark:text-emerald-100 border border-emerald-300 dark:border-emerald-700 hover:bg-emerald-200 transition-colors"
          >
            {t(lang, 'Email නැවත යවන්න', 'Resend Email', 'மீண்டும் அனுப்பு')}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onSignOut}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-emerald-900 dark:text-emerald-100 bg-emerald-900/5 dark:bg-emerald-900/40"
          >
            {APP_STRINGS.actions.signOut[lang]}
          </button>
        </div>
      </div>
    </div>
  );
};
