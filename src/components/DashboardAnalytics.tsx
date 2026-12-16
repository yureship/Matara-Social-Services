import React, { useMemo } from 'react';
import {
  Accessibility,
  ArrowRight,
  Banknote,
  HeartHandshake,
  Home,
  Package,
  Users,
} from 'lucide-react';
import { AppLanguage, Beneficiary, WelfareActivity, WelfareCategory } from '../types';
import { calculateAgeFromDob } from '../utils/sriLankaUtils';

interface DashboardAnalyticsProps {
  beneficiaries: Beneficiary[];
  welfareActivities: WelfareActivity[];
  lang: AppLanguage;
  onNavigateTab: (tab: 'registry' | 'welfare' | 'sheets', filterCategory?: WelfareCategory) => void;
}

export const DashboardAnalytics: React.FC<DashboardAnalyticsProps> = ({
  beneficiaries,
  welfareActivities,
  lang,
  onNavigateTab,
}) => {
  const analytics = useMemo(() => {
    const total = beneficiaries.length;
    const disabledCount = beneficiaries.filter(
      (b) => b.beneficiaryGroup === 'disabled' || b.beneficiaryGroup === 'both'
    ).length;
    const elderlyCount = beneficiaries.filter(
      (b) => b.beneficiaryGroup === 'elderly' || b.beneficiaryGroup === 'both'
    ).length;

    const allowances = welfareActivities.filter((w) => w.serviceCategory === 'allowance');
    const equipment = welfareActivities.filter((w) => w.serviceCategory === 'equipment');
    const housing = welfareActivities.filter((w) => w.serviceCategory === 'housing_aid');
    const rehab = welfareActivities.filter((w) => w.serviceCategory === 'rehabilitation');

    const totalAllowanceRs = allowances
      .filter((a) => a.status === 'disbursed' || a.status === 'completed' || a.status === 'approved')
      .reduce((acc, a) => acc + (a.numericAmount || 0), 0);

    const totalHousingRs = housing
      .filter((a) => a.status === 'disbursed' || a.status === 'completed' || a.status === 'approved')
      .reduce((acc, a) => acc + (a.numericAmount || 0), 0);

    // Disability distribution
    const disabilityMap = new Map<string, number>();
    for (const b of beneficiaries) {
      const key = (b.disabilityStatus || 'Unspecified').trim();
      disabilityMap.set(key, (disabilityMap.get(key) || 0) + 1);
    }
    const disabilityBreakdown = Array.from(disabilityMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    // GN division distribution
    const gnMap = new Map<string, number>();
    for (const b of beneficiaries) {
      const gn = (b.gnDivision || 'Other Matara DS GN').trim();
      gnMap.set(gn, (gnMap.get(gn) || 0) + 1);
    }
    const gnBreakdown = Array.from(gnMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    // Gender & Age brackets
    let male = 0;
    let female = 0;
    let youth = 0; // <18
    let adult = 0; // 18-59
    let preSenior = 0; // 60-69
    let senior70Plus = 0; // 70+
    let unknownAge = 0;

    for (const b of beneficiaries) {
      if (b.gender === 'Female') female++;
      else male++;

      const age = calculateAgeFromDob(b.dob);
      if (age === null) unknownAge++;
      else if (age < 18) youth++;
      else if (age < 60) adult++;
      else if (age < 70) preSenior++;
      else senior70Plus++;
    }

    const pendingWelfare = welfareActivities.filter(
      (w) => w.status === 'requested' || w.status === 'approved'
    ).length;

    return {
      total,
      disabledCount,
      elderlyCount,
      allowancesCount: allowances.length,
      equipmentCount: equipment.length,
      housingCount: housing.length,
      rehabCount: rehab.length,
      totalAllowanceRs,
      totalHousingRs,
      disabilityBreakdown,
      gnBreakdown,
      male,
      female,
      youth,
      adult,
      preSenior,
      senior70Plus,
      unknownAge,
      pendingWelfare,
    };
  }, [beneficiaries, welfareActivities]);

  const maxDisability = Math.max(1, ...analytics.disabilityBreakdown.map((d) => d[1]));
  const maxGn = Math.max(1, ...analytics.gnBreakdown.map((g) => g[1]));

  return (
    <div className="space-y-8">
      {/* Pastel Division Cards (Social Services Only) */}
      <section aria-label="Social Services Division Overview">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-4">
          <div>
            <h2 className="text-xl font-bold text-emerald-950">
              {lang === 'si'
                ? 'සමාජ සේවා අංශයේ සාරාංශය සහ දත්ත විශ්ලේෂණය'
                : 'Social Services Overview & Data Analytics'}
            </h2>
            <p className="text-xs text-emerald-900/70 mt-0.5">
              {lang === 'si'
                ? 'මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය · ආබාධිත හා වැඩිහිටි සුබසාධන කාර්යයන් පමණි'
                : 'Matara Divisional Secretariat · Disabled & Elderly Social Services Scope Only'}
            </p>
          </div>
          <div className="text-xs text-emerald-900/70 font-mono-tabular">
            {lang === 'si' ? 'පොරොත්තු ඉල්ලීම්: ' : 'Pending Aid Requests: '}
            <span className="font-semibold text-emerald-950">{analytics.pendingWelfare}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {/* Card 1: Disabled Beneficiaries - Soft Mint Pastel */}
          <button
            type="button"
            onClick={() => onNavigateTab('registry')}
            className="text-left rounded-2xl p-5 bg-emerald-50/90 border border-emerald-200/80 hover:border-emerald-400 transition-colors flex flex-col justify-between gap-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-900/80">
                {lang === 'si' ? 'ආබාධිත පුද්ගලයන්' : 'Disabled Citizens'}
              </span>
              <Accessibility className="w-5 h-5 text-emerald-700" />
            </div>
            <div>
              <p className="text-3xl font-bold text-emerald-950 font-mono-tabular">
                {analytics.disabledCount}
              </p>
              <p className="text-xs text-emerald-800/75 mt-1">
                {lang === 'si' ? 'මුළු ලියාපදිංචි' : 'Registered in registry'}
              </p>
            </div>
          </button>

          {/* Card 2: Elderly Citizens - Soft Teal Pastel */}
          <button
            type="button"
            onClick={() => onNavigateTab('registry')}
            className="text-left rounded-2xl p-5 bg-teal-50/90 border border-teal-200/80 hover:border-teal-400 transition-colors flex flex-col justify-between gap-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-teal-900/80">
                {lang === 'si' ? 'වැඩිහිටි පුද්ගලයන්' : 'Elderly Citizens'}
              </span>
              <Users className="w-5 h-5 text-teal-700" />
            </div>
            <div>
              <p className="text-3xl font-bold text-teal-950 font-mono-tabular">
                {analytics.elderlyCount}
              </p>
              <p className="text-xs text-teal-800/75 mt-1 font-mono-tabular">
                {lang === 'si'
                  ? `වයස 70+: ${analytics.senior70Plus}`
                  : `Age 70+: ${analytics.senior70Plus}`}
              </p>
            </div>
          </button>

          {/* Card 3: Allowances - Soft Amber Pastel */}
          <button
            type="button"
            onClick={() => onNavigateTab('welfare', 'allowance')}
            className="text-left rounded-2xl p-5 bg-amber-50/90 border border-amber-200/80 hover:border-amber-400 transition-colors flex flex-col justify-between gap-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-amber-900/80">
                {lang === 'si' ? 'දීමනා ලබාදීම' : 'Allowances'}
              </span>
              <Banknote className="w-5 h-5 text-amber-700" />
            </div>
            <div>
              <p className="text-3xl font-bold text-amber-950 font-mono-tabular">
                {analytics.allowancesCount}
              </p>
              <p className="text-xs text-amber-900/75 mt-1 font-mono-tabular">
                Rs. {analytics.totalAllowanceRs.toLocaleString()}
              </p>
            </div>
          </button>

          {/* Card 4: Assistive Equipment - Soft Sky Pastel */}
          <button
            type="button"
            onClick={() => onNavigateTab('welfare', 'equipment')}
            className="text-left rounded-2xl p-5 bg-sky-50/90 border border-sky-200/80 hover:border-sky-400 transition-colors flex flex-col justify-between gap-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-sky-900/80">
                {lang === 'si' ? 'උපකරණ ලබාදීම' : 'Assistive Equipment'}
              </span>
              <Package className="w-5 h-5 text-sky-700" />
            </div>
            <div>
              <p className="text-3xl font-bold text-sky-950 font-mono-tabular">
                {analytics.equipmentCount}
              </p>
              <p className="text-xs text-sky-900/75 mt-1">
                {lang === 'si' ? 'රෝද පුටු, කිහිලිකරු ආදිය' : 'Wheelchairs, aids & kits'}
              </p>
            </div>
          </button>

          {/* Card 5: Housing Aid - Soft Rose Pastel */}
          <button
            type="button"
            onClick={() => onNavigateTab('welfare', 'housing_aid')}
            className="text-left rounded-2xl p-5 bg-rose-50/85 border border-rose-200/80 hover:border-rose-400 transition-colors flex flex-col justify-between gap-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-rose-900/80">
                {lang === 'si' ? 'නිවාස ආධාර' : 'Housing Aid'}
              </span>
              <Home className="w-5 h-5 text-rose-700" />
            </div>
            <div>
              <p className="text-3xl font-bold text-rose-950 font-mono-tabular">
                {analytics.housingCount}
              </p>
              <p className="text-xs text-rose-900/75 mt-1 font-mono-tabular">
                Rs. {analytics.totalHousingRs.toLocaleString()}
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* Analytical Breakdown Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Disability Category Breakdown */}
        <section className="lg:col-span-6 glass-surface rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-emerald-950">
                {lang === 'si' ? 'ආබාධිත භාවය අනුව වර්ගීකරණය' : 'Disability & Category Distribution'}
              </h3>
              <p className="text-xs text-emerald-900/65">
                {lang === 'si' ? 'ලියාපදිංචි පුද්ගලයන්ගේ සැබෑ දත්ත විශ්ලේෂණය' : 'Live breakdown from beneficiary register'}
              </p>
            </div>
            <span className="text-xs font-mono-tabular text-emerald-800 font-semibold">
              {analytics.total} {lang === 'si' ? 'දෙනෙක්' : 'total'}
            </span>
          </div>

          {analytics.disabilityBreakdown.length === 0 ? (
            <div className="py-10 text-center text-sm text-emerald-900/65 space-y-3">
              <p>
                {lang === 'si'
                  ? 'දත්ත විශ්ලේෂණය කිරීමට ප්‍රතිලාභීන් ඇතුළත් කරන්න හෝ Google Sheet සම්බන්ධ කරන්න.'
                  : 'Add beneficiaries or import your Google Sheet to view disability analytics.'}
              </p>
              <button
                type="button"
                onClick={() => onNavigateTab('sheets')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-900 text-white text-xs font-semibold hover:bg-emerald-800 transition-colors"
              >
                <span>{lang === 'si' ? 'Google Sheet සම්බන්ධ කරන්න' : 'Connect Google Sheet'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="space-y-3.5">
              {analytics.disabilityBreakdown.map(([label, count]) => {
                const pct = Math.round((count / maxDisability) * 100);
                return (
                  <div key={label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-emerald-950 truncate pr-3">{label}</span>
                      <span className="font-mono-tabular font-semibold text-emerald-800 shrink-0">
                        {count}
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-emerald-950/8 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-800 to-emerald-500 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* GN Division Coverage */}
        <section className="lg:col-span-6 glass-surface rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-emerald-950">
                {lang === 'si' ? 'ග්‍රාම නිලධාරී වසම් අනුව ව්‍යාප්තිය' : 'Grama Niladhari Division Coverage'}
              </h3>
              <p className="text-xs text-emerald-900/65">
                {lang === 'si' ? 'ප්‍රාදේශීය ලේකම් කොට්ඨාසයේ ඉහළම වසම්' : 'Top divisions by registered cases'}
              </p>
            </div>
            <span className="text-xs font-mono-tabular text-emerald-800 font-semibold">
              {analytics.gnBreakdown.length} {lang === 'si' ? 'වසම්' : 'divisions'}
            </span>
          </div>

          {analytics.gnBreakdown.length === 0 ? (
            <div className="py-10 text-center text-sm text-emerald-900/65">
              {lang === 'si' ? 'තවමත් වසම් දත්ත නොමැත.' : 'No division records loaded yet.'}
            </div>
          ) : (
            <div className="space-y-3.5">
              {analytics.gnBreakdown.map(([gn, count]) => {
                const pct = Math.round((count / maxGn) * 100);
                return (
                  <div key={gn} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-emerald-950 truncate pr-3">{gn}</span>
                      <span className="font-mono-tabular font-semibold text-teal-800 shrink-0">
                        {count}
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-teal-950/8 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-teal-700 to-emerald-400 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Demographics & Rehabilitation Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <section className="glass-surface rounded-2xl p-6 space-y-4">
          <h3 className="text-sm font-bold text-emerald-950">
            {lang === 'si' ? 'ස්ත්‍රී / පුරුෂ අනුපාතය' : 'Gender Breakdown'}
          </h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-xl bg-emerald-50/80 border border-emerald-200/70 p-4">
              <p className="text-xs text-emerald-800">
                {lang === 'si' ? 'පුරුෂ (Male)' : 'Male'}
              </p>
              <p className="text-2xl font-bold text-emerald-950 font-mono-tabular mt-1">
                {analytics.male}
              </p>
            </div>
            <div className="rounded-xl bg-teal-50/80 border border-teal-200/70 p-4">
              <p className="text-xs text-teal-800">
                {lang === 'si' ? 'ස්ත්‍රී (Female)' : 'Female'}
              </p>
              <p className="text-2xl font-bold text-teal-950 font-mono-tabular mt-1">
                {analytics.female}
              </p>
            </div>
          </div>
        </section>

        <section className="glass-surface rounded-2xl p-6 space-y-4">
          <h3 className="text-sm font-bold text-emerald-950">
            {lang === 'si' ? 'වයස් කාණ්ඩ විශ්ලේෂණය' : 'Age Demographics'}
          </h3>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-white/70 border border-emerald-900/10">
              <span className="text-emerald-900/75">0–17 yrs</span>
              <span className="font-mono-tabular font-bold text-emerald-950">{analytics.youth}</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-white/70 border border-emerald-900/10">
              <span className="text-emerald-900/75">18–59 yrs</span>
              <span className="font-mono-tabular font-bold text-emerald-950">{analytics.adult}</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-white/70 border border-emerald-900/10">
              <span className="text-emerald-900/75">60–69 yrs</span>
              <span className="font-mono-tabular font-bold text-emerald-950">{analytics.preSenior}</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-amber-50/90 border border-amber-200/80">
              <span className="text-amber-900 font-medium">70+ yrs</span>
              <span className="font-mono-tabular font-bold text-amber-950">{analytics.senior70Plus}</span>
            </div>
          </div>
        </section>

        <section className="glass-surface rounded-2xl p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-sm font-bold text-emerald-950">
                {lang === 'si' ? 'පුණරුත්තාපන සැලසුම්' : 'Rehabilitation Plans'}
              </h3>
              <p className="text-xs text-emerald-900/65 mt-0.5">
                {lang === 'si' ? 'වැඩිහිටි කමිටු සහ හැඳුනුම්පත්' : 'CBR plans & ID issuance'}
              </p>
            </div>
            <HeartHandshake className="w-5 h-5 text-emerald-700" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-3xl font-bold text-emerald-950 font-mono-tabular">
              {analytics.rehabCount}
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('welfare', 'rehabilitation')}
              className="text-xs font-semibold text-emerald-800 hover:text-emerald-950 inline-flex items-center gap-1"
            >
              <span>{lang === 'si' ? 'වැඩිදුර බලන්න' : 'View programs'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
