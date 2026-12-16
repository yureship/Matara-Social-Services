import React from 'react';
import { Clock, FileSpreadsheet, QrCode, ShieldCheck, Users } from 'lucide-react';
import { AppLanguage, StaffMember } from '../types';
import { SriLankaEmblem } from './SriLankaEmblem';

interface SignedOutPortalProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
  lang: AppLanguage;
  onToggleLang: () => void;
}

export const SignedOutPortal: React.FC<SignedOutPortalProps> = ({
  onSignIn,
  isSigningIn,
  notice,
  lang,
  onToggleLang,
}) => {
  return (
    <div className="min-h-screen flex flex-col justify-between p-6 md:p-10">
      <div className="max-w-6xl w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3">
          <SriLankaEmblem className="w-10 h-10 shrink-0" />
          <span className="font-display font-bold text-emerald-950 text-base md:text-lg">
            {lang === 'si'
              ? 'මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය'
              : 'Matara Divisional Secretariat'}
          </span>
        </div>
        <button
          type="button"
          onClick={onToggleLang}
          className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-emerald-900 bg-white/80 border border-emerald-900/15 hover:bg-white transition-colors whitespace-nowrap"
        >
          {lang === 'si' ? 'English' : 'සිංහල'}
        </button>
      </div>

      <main className="max-w-5xl w-full mx-auto my-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <section className="lg:col-span-7 glass-royal rounded-3xl p-8 md:p-10 text-white flex flex-col justify-between gap-8">
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <SriLankaEmblem className="w-16 h-16 shrink-0" />
              <div>
                <p className="text-xs font-medium text-emerald-200 tracking-wide">
                  {lang === 'si'
                    ? 'ශ්‍රී ලංකා ප්‍රජාතාන්ත්‍රික සමාජවාදී ජනරජය'
                    : 'Democratic Socialist Republic of Sri Lanka'}
                </p>
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-balance mt-1">
                  {lang === 'si'
                    ? 'සමාජ සේවා අංශය — දත්ත කළමනාකරණ පද්ධතිය'
                    : 'Social Services Division — Beneficiary & Welfare Portal'}
                </h1>
              </div>
            </div>

            <p className="text-sm md:text-base text-emerald-100/90 leading-relaxed max-w-2xl">
              {lang === 'si'
                ? 'මාතර ප්‍රාදේශීය ලේකම් කාර්යාලයේ සමාජ සේවා අංශය මගින් ආබාධිත හා වැඩිහිටි පුද්ගලයන්ගේ තොරතුරු ආරක්ෂිතව ලියාපදිංචි කිරීම, දීමනා, උපකරණ හා නිවාස ආධාර කළමනාකරණය, QR හැඳුනුම්පත් නිකුත් කිරීම සහ Google Sheets සමඟ සම්බන්ධ කිරීම සඳහා වූ නිල පද්ධතියයි.'
                : 'Official digital registry for the Social Services Division of Matara Divisional Secretariat to register persons with disabilities and elderly citizens, manage allowances, assistive equipment, and housing aid, issue QR ID cards, and sync with your existing Google Sheet.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-emerald-50/90">
            <div className="rounded-xl bg-white/10 border border-white/15 p-4 space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-white">
                <Users className="w-4 h-4 text-emerald-300" />
                <span>{lang === 'si' ? 'ආබාධිත හා වැඩිහිටි ලේඛනය' : 'Beneficiary Registry'}</span>
              </div>
              <p className="text-emerald-100/80">
                {lang === 'si'
                  ? 'NIC අංකයෙන් උපන් දිනය හා ස්ත්‍රී/පුරුෂ භාවය ස්වයංක්‍රීයව ගණනය වේ.'
                  : 'Smart Sri Lankan NIC parsing auto-fills date of birth, age, and gender.'}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/15 p-4 space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-white">
                <FileSpreadsheet className="w-4 h-4 text-emerald-300" />
                <span>{lang === 'si' ? 'Google Sheets සම්බන්ධතාව' : 'Google Sheets Sync'}</span>
              </div>
              <p className="text-emerald-100/80">
                {lang === 'si'
                  ? 'දැනට පවතින Google Sheet දත්ත සෘජුවම හෝ Apps Script හරහා සම්බන්ධ කරන්න.'
                  : 'Connect your existing 12-column Google Sheet directly or via Apps Script.'}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/15 p-4 space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-white">
                <QrCode className="w-4 h-4 text-emerald-300" />
                <span>{lang === 'si' ? 'QR හැඳුනුම්පත් පද්ධතිය' : 'QR ID & Instant Lookup'}</span>
              </div>
              <p className="text-emerald-100/80">
                {lang === 'si'
                  ? 'සෑම ප්‍රතිලාභියෙකුටම මුද්‍රණය කළ හැකි QR හැඳුනුම්පතක්.'
                  : 'Generate printable official QR ID cards for rapid verification.'}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/15 p-4 space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-white">
                <ShieldCheck className="w-4 h-4 text-emerald-300" />
                <span>{lang === 'si' ? 'නිලධාරී ප්‍රවේශ පාලනය' : 'Role-Based Security'}</span>
              </div>
              <p className="text-emerald-100/80">
                {lang === 'si'
                  ? 'එක් එක් නිලධාරියාට වෙනම අවසර හා ආරක්ෂිත පද්ධති පාලනය.'
                  : 'Granular officer permissions, audit logs, and protected admin tiers.'}
              </p>
            </div>
          </div>
        </section>

        <section className="lg:col-span-5 glass-surface rounded-3xl p-8 md:p-10 flex flex-col justify-center space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-emerald-800">
              {lang === 'si' ? 'නිලධාරී පිවිසුම' : 'Authorized Staff Sign-In'}
            </p>
            <h2 className="text-2xl font-bold text-emerald-950">
              {lang === 'si' ? 'පද්ධතියට පිවිසෙන්න' : 'Connect Your Google Account'}
            </h2>
            <p className="text-sm text-emerald-900/75 leading-relaxed">
              {lang === 'si'
                ? 'සමාජ සේවා අංශයේ දත්ත පද්ධතියට සහ ඔබගේ Google Sheets ලේඛනයට ප්‍රවේශ වීම සඳහා ඔබගේ නිල Google ගිණුමෙන් පිවිසෙන්න.'
                : 'Sign in with your Google account to access the Social Services database and authorize read/write access to your connected Google Sheets.'}
            </p>
          </div>

          {notice && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-800 leading-relaxed space-y-2">
              <p>{notice}</p>
              <a
                href={typeof window !== 'undefined' ? window.location.href : '#'}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block font-semibold text-emerald-900 underline hover:text-emerald-700"
              >
                {lang === 'si'
                  ? 'නව Tab එකක App එක විවෘත කර පිවිසෙන්න →'
                  : 'Open app in a new browser tab to sign in →'}
              </a>
            </div>
          )}

          <div className="pt-2">
            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="gsi-material-button w-full"
            >
              <div className="gsi-material-button-icon">
                <svg
                  version="1.1"
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 48 48"
                  style={{ display: 'block' }}
                >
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
                  ? lang === 'si'
                    ? 'පිවිසෙමින් පවතී...'
                    : 'Signing in...'
                  : 'Sign in with Google'}
              </span>
            </button>
            <div className="mt-3 text-center">
              <a
                href={typeof window !== 'undefined' ? window.location.href : '#'}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-medium text-emerald-800 hover:text-emerald-950 underline"
              >
                {lang === 'si'
                  ? 'Preview තුළ popup අවහිර වන්නේ නම් නව Tab එකක විවෘත කරන්න ↗'
                  : 'Popup blocked in preview? Open in a new browser tab ↗'}
              </a>
            </div>
          </div>

          <div className="pt-4 border-t border-emerald-900/10 text-xs text-emerald-900/65 space-y-1">
            <p>
              {lang === 'si'
                ? '• නව නිලධාරීන් සඳහා System Admin අනුමැතිය අවශ්‍ය වේ.'
                : '• New officer accounts require System Admin approval before viewing citizen data.'}
            </p>
            <p>
              {lang === 'si'
                ? '• සියලුම දත්ත පරිශීලනයන් ආරක්ෂිත ලෙස සටහන් වේ.'
                : '• All registry edits and welfare disbursements are securely audited.'}
            </p>
          </div>
        </section>
      </main>

      <footer className="max-w-6xl w-full mx-auto text-center text-xs text-emerald-900/60">
        {lang === 'si'
          ? 'මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය · සමාජ සේවා අංශය'
          : 'Matara Divisional Secretariat · Social Services Division'}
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
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="glass-surface max-w-lg w-full rounded-3xl p-8 text-center space-y-6">
        <div className="flex justify-center">
          <SriLankaEmblem className="w-16 h-16" />
        </div>
        <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center mx-auto">
          <Clock className="w-6 h-6" />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-bold text-emerald-950">
            {isSuspended
              ? lang === 'si'
                ? 'ගිණුම තාවකාලිකව අත්හිටුවා ඇත'
                : 'Account Suspended'
              : lang === 'si'
              ? 'ප්‍රවේශ අනුමැතිය අපේක්ෂාවෙන්'
              : 'Pending Administrator Approval'}
          </h2>
          <p className="text-sm text-emerald-900/75 leading-relaxed">
            {isSuspended
              ? lang === 'si'
                ? 'ඔබගේ නිලධාරී ප්‍රවේශය පරිපාලක විසින් අත්හිටුවා ඇත. කරුණාකර සමාජ සේවා අංශයේ System Admin අමතන්න.'
                : 'Your officer access has been suspended. Please contact the Social Services Division System Administrator.'
              : lang === 'si'
              ? `ඔබ දැනට පිවිසී සිටින්නේ (${staffProfile?.email || ''}) ගිණුමෙනි. පද්ධතියට පිවිසීමට පෙර ප්‍රධාන පරිපාලක (yureship@gmail.com) හෝ System Admin විසින් "ප්‍රවේශ පාලනය" තුළින් මෙම ගිණුම Active කළ යුතුය.`
              : `You are currently signed in as (${staffProfile?.email || ''}). An Admin (or primary administrator yureship@gmail.com) must set this account to Active in Access Control first.`}
          </p>
        </div>

        {switchNotice && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-800">
            {switchNotice}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={switchBusy}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-900 text-white hover:bg-emerald-800 transition-colors"
          >
            {lang === 'si' ? 'තත්ත්වය පරීක්ෂා කරන්න' : 'Check Approval Status'}
          </button>
          <button
            type="button"
            onClick={onSwitchAccount}
            disabled={switchBusy}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-100 text-emerald-950 border border-emerald-300 hover:bg-emerald-200 transition-colors"
          >
            {switchBusy
              ? lang === 'si'
                ? 'මාරු වෙමින්...'
                : 'Switching...'
              : lang === 'si'
              ? 'වෙනත් ගිණුමකින් (Super Admin) පිවිසෙන්න'
              : 'Switch Google Account'}
          </button>
          <button
            type="button"
            onClick={onSignOut}
            disabled={switchBusy}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-emerald-900 bg-emerald-900/5 hover:bg-emerald-900/10 transition-colors"
          >
            {lang === 'si' ? 'ඉවත් වන්න' : 'Sign Out'}
          </button>
        </div>
      </div>
    </div>
  );
};
