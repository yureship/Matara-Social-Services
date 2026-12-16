import React, { useMemo, useState } from 'react';
import {
  Accessibility,
  ArrowRight,
  Banknote,
  Building2,
  FileSpreadsheet,
  HeartHandshake,
  Home,
  Package,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  AppLanguage,
  Beneficiary,
  DivisionProgramModule,
  DivisionProgramRecord,
  SectionId,
  StaffMember,
  SystemSetting,
  VoluntaryOrg,
  WelfareActivity,
  WelfareCategory,
} from '../types';
import {
  calculateAgeFromDob,
  DIVISION_PROGRAM_CATALOG,
  getSectionLabel,
  SERVICE_SECTIONS_12,
  STAFF_ROLE_LABELS,
  VOLUNTARY_ORG_SCOPES,
} from '../utils/sriLankaUtils';
import { t } from '../utils/i18n';

interface DashboardAnalyticsProps {
  beneficiaries: Beneficiary[];
  welfareActivities: WelfareActivity[];
  divisionPrograms: DivisionProgramRecord[];
  voluntaryOrgs: VoluntaryOrg[];
  staffMembers: StaffMember[];
  allSheetSettings: Record<string, SystemSetting>;
  assignedSections: SectionId[];
  isExecutiveOversight: boolean;
  discoveredTabsCount: number;
  lang: AppLanguage;
  onNavigateTab: (
    tab: 'registry' | 'welfare' | 'orgs' | 'sheets',
    filterCategory?: WelfareCategory,
    programModule?: DivisionProgramModule
  ) => void;
}

export const DashboardAnalytics: React.FC<DashboardAnalyticsProps> = ({
  beneficiaries,
  welfareActivities,
  divisionPrograms,
  voluntaryOrgs,
  staffMembers,
  allSheetSettings,
  assignedSections,
  isExecutiveOversight,
  discoveredTabsCount,
  lang,
  onNavigateTab,
}) => {
  const accessibleSections = useMemo(() => {
    if (isExecutiveOversight) return SERVICE_SECTIONS_12;
    const allowed = new Set<SectionId>(assignedSections);
    return SERVICE_SECTIONS_12.filter((s) => allowed.has(s.id));
  }, [isExecutiveOversight, assignedSections]);

  const [selectedSection, setSelectedSection] = useState<'all' | SectionId>(() =>
    !isExecutiveOversight && accessibleSections.length === 1
      ? accessibleSections[0].id
      : 'all'
  );

  const activeSectionFilter: 'all' | SectionId = useMemo(() => {
    if (selectedSection === 'all') return 'all';
    return accessibleSections.some((s) => s.id === selectedSection)
      ? selectedSection
      : accessibleSections[0]?.id || 'all';
  }, [selectedSection, accessibleSections]);

  const activeSectionDef = useMemo(
    () =>
      activeSectionFilter === 'all'
        ? null
        : SERVICE_SECTIONS_12.find((s) => s.id === activeSectionFilter) || null,
    [activeSectionFilter]
  );

  // Active officers assigned to a given section
  const getOfficersForSection = (sectionId: SectionId): StaffMember[] => {
    return staffMembers.filter((st) => {
      if (st.status !== 'active') return false;
      if (
        st.role === 'divisional_secretary' ||
        st.role === 'assistant_ds' ||
        st.role === 'system_admin'
      ) {
        return false; // Executive/Admin listed separately; focus strip on assigned Subject Officers & Section Heads
      }
      return Array.isArray(st.assignedSections) && st.assignedSections.includes(sectionId);
    });
  };

  const sectionOfficers = useMemo(() => {
    if (!activeSectionDef) return [];
    const dedicated = getOfficersForSection(activeSectionDef.id);
    if (dedicated.length > 0) return dedicated;
    return staffMembers.filter(
      (st) =>
        st.status === 'active' &&
        (st.role === 'section_head' || st.role === 'subject_officer') &&
        Array.isArray(st.assignedSections) &&
        st.assignedSections.includes(activeSectionDef.id)
    );
  }, [activeSectionDef, staffMembers]);

  const analytics = useMemo(() => {
    const total = beneficiaries.length;
    const disabledList = beneficiaries.filter(
      (b) => b.beneficiaryGroup === 'disabled' || b.beneficiaryGroup === 'both'
    );
    const elderlyList = beneficiaries.filter(
      (b) => b.beneficiaryGroup === 'elderly' || b.beneficiaryGroup === 'both'
    );

    const activeBens =
      activeSectionFilter === '01'
        ? disabledList
        : activeSectionFilter === '02'
        ? elderlyList
        : beneficiaries;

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

    const disabilityMap = new Map<string, number>();
    for (const b of activeBens) {
      const key = (b.disabilityStatus || 'Unspecified').trim();
      disabilityMap.set(key, (disabilityMap.get(key) || 0) + 1);
    }
    const disabilityBreakdown = Array.from(disabilityMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    const gnMap = new Map<string, number>();
    for (const b of activeBens) {
      const gn = (b.gnDivision || 'Other Matara DS GN').trim();
      gnMap.set(gn, (gnMap.get(gn) || 0) + 1);
    }
    const gnBreakdown = Array.from(gnMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    let male = 0;
    let female = 0;
    let youth = 0;
    let adult = 0;
    let preSenior = 0;
    let senior70Plus = 0;

    for (const b of activeBens) {
      if (b.gender === 'Female') female++;
      else male++;

      const age = calculateAgeFromDob(b.dob);
      if (age !== null) {
        if (age < 18) youth++;
        else if (age < 60) adult++;
        else if (age < 70) preSenior++;
        else senior70Plus++;
      }
    }

    const pendingWelfare = welfareActivities.filter(
      (w) => w.status === 'requested' || w.status === 'approved'
    ).length;

    return {
      total,
      activeBensCount: activeBens.length,
      disabledCount: disabledList.length,
      elderlyCount: elderlyList.length,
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
      pendingWelfare,
    };
  }, [beneficiaries, welfareActivities, activeSectionFilter]);

  const maxDisability = Math.max(1, ...analytics.disabilityBreakdown.map((d) => d[1]));
  const maxGn = Math.max(1, ...analytics.gnBreakdown.map((g) => g[1]));

  const sectionProgramAnalytics = useMemo(() => {
    if (!activeSectionDef?.programModule) return null;
    const mod = activeSectionDef.programModule;
    const rows = divisionPrograms.filter((p) => p.programModule === mod);
    const statusMap = {
      active: rows.filter((r) => r.status === 'active').length,
      completed: rows.filter((r) => r.status === 'completed').length,
      verified: rows.filter((r) => r.status === 'verified').length,
      pending: rows.filter((r) => r.status === 'pending').length,
      referred: rows.filter((r) => r.status === 'referred').length,
    };
    const gnMap = new Map<string, number>();
    for (const r of rows) {
      const gn = (r.gnDivision || 'Matara DS').trim();
      gnMap.set(gn, (gnMap.get(gn) || 0) + 1);
    }
    const topGn = Array.from(gnMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
    return { mod, rows, statusMap, topGn };
  }, [activeSectionDef, divisionPrograms]);

  const sectionSheetSetting = useMemo(() => {
    if (!activeSectionDef) return null;
    if (activeSectionDef.id === '01' || activeSectionDef.id === '02') {
      return allSheetSettings['sheet_config'] || null;
    }
    return allSheetSettings[`section_${activeSectionDef.id}`] || null;
  }, [activeSectionDef, allSheetSettings]);

  const getCountForSection = (id: SectionId): number => {
    if (id === '01') return analytics.disabledCount;
    if (id === '02') return analytics.elderlyCount;
    if (id === '09') return voluntaryOrgs.length;
    const sec = SERVICE_SECTIONS_12.find((s) => s.id === id);
    if (sec?.programModule) {
      return divisionPrograms.filter((p) => p.programModule === sec.programModule).length;
    }
    return 0;
  };

  return (
    <div className="space-y-6">
      {/* Section Analytics Selector Bar */}
      <section className="glass-surface rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-emerald-950 dark:text-emerald-50">
              {t(
                lang,
                'මාතර කඩවත්සතර ප්‍රාදේශීය ලේකම් කාර්යාලය — අංශ 12 විශ්ලේෂණ පුවරුව',
                'Matara Kadawathsathara DS — 12-Section Analytics Dashboard',
                'மாத்தறை கடவத் சதர பிரதேச செயலகம் — 12 பிரிவுகள் பகுப்பாய்வு'
              )}
            </h2>
            <p className="text-xs text-emerald-900/70 dark:text-emerald-200/75 mt-0.5">
              {isExecutiveOversight
                ? t(
                    lang,
                    'සම්පූර්ණ අංශ 12ම අධීක්ෂණ ප්‍රවේශය (ප්‍රාදේශීය ලේකම් / සහකාර ප්‍රා.ලේ. / පරිපාලක)',
                    'Full Executive Oversight across all 12 Social Service sections',
                    'அனைத்து 12 பிரிவுகளின் முழுமையான கண்காணிப்பு'
                  )
                : t(
                    lang,
                    `ඔබට පවරා ඇති අංශ (${accessibleSections.length}) සඳහා සජීවී විශ්ලේෂණ`,
                    `Scoped live analytics for your ${accessibleSections.length} assigned section(s)`,
                    `உங்களுக்கு ஒதுக்கப்பட்ட ${accessibleSections.length} பிரிவுகளுக்கான பகுப்பாய்வு`
                  )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-emerald-900/75 dark:text-emerald-200/80 font-mono-tabular">
            <span>
              {t(lang, 'වසම් ටැබ්:', 'GN Tabs:', 'பிரிவு தாவல்கள்:')}{' '}
              <strong className="text-emerald-950 dark:text-emerald-50">
                {discoveredTabsCount || analytics.gnBreakdown.length} / 66
              </strong>
            </span>
            <span>·</span>
            <span>
              {t(lang, 'සක්‍රිය නිලධාරීන්:', 'Active Staff:', 'செயலில் உள்ளோர்:')}{' '}
              <strong className="text-emerald-950 dark:text-emerald-50">
                {staffMembers.filter((s) => s.status === 'active').length}
              </strong>
            </span>
          </div>
        </div>

        {/* Section Switcher Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {(isExecutiveOversight || accessibleSections.length > 1) && (
            <button
              type="button"
              onClick={() => setSelectedSection('all')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                activeSectionFilter === 'all'
                  ? 'bg-emerald-900 dark:bg-emerald-600 text-white'
                  : 'bg-emerald-950/5 dark:bg-emerald-900/40 text-emerald-950 dark:text-emerald-100 hover:bg-emerald-950/10'
              }`}
            >
              {isExecutiveOversight
                ? t(lang, 'සියලුම අංශ 12', 'All 12 Sections', 'அனைத்து 12 பிரிவுகள்')
                : t(
                    lang,
                    `මගේ අංශ (${accessibleSections.length})`,
                    `My Sections (${accessibleSections.length})`,
                    `என் பிரிவுகள் (${accessibleSections.length})`
                  )}
            </button>
          )}

          {accessibleSections.map((sec) => {
            const active = activeSectionFilter === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setSelectedSection(sec.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-emerald-900 dark:bg-emerald-600 text-white border-emerald-900'
                    : 'bg-white/75 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-100 border-emerald-900/15 dark:border-emerald-700/40 hover:border-emerald-600'
                }`}
              >
                {sec.id} · {lang === 'si' ? sec.shortSi : lang === 'ta' ? sec.shortTa : sec.shortEn}
              </button>
            );
          })}
        </div>
      </section>

      {/* Assigned Subject Officer Profile Strip when viewing a single section */}
      {activeSectionDef && (
        <section className="glass-surface rounded-2xl p-6 space-y-4 border border-emerald-900/15 dark:border-emerald-700/40">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-xs font-mono-tabular font-bold text-emerald-800 dark:text-emerald-300">
                SECTION {activeSectionDef.id}
              </span>
              <h3 className="text-lg font-bold text-emerald-950 dark:text-emerald-50">
                {getSectionLabel(activeSectionDef, lang)}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {sectionSheetSetting?.spreadsheetId || sectionSheetSetting?.appsScriptUrl ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>
                    {t(lang, 'Google Sheet සම්බන්ධයි', 'Google Sheet Linked', 'Sheet இணைக்கப்பட்டது')}
                  </span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigateTab('sheets')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-200 text-xs font-semibold"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>
                    {t(lang, 'Google Sheet සම්බන්ධ කරන්න', 'Connect Section Sheet', 'Sheet இணைக்க')}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  onNavigateTab(
                    activeSectionDef.targetTab,
                    undefined,
                    activeSectionDef.programModule
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-900 dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-800 transition-colors"
              >
                <span>{t(lang, 'අංශ දත්ත විවෘත කරන්න', 'Open Section Records', 'பதிவுகளைத் திற')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Assigned Officers with Name, Designation & Profile Picture */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-emerald-900/75 dark:text-emerald-200/80 flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
              <span>
                {t(
                  lang,
                  'මෙම අංශය සඳහා පත් කළ විෂය නිලධාරීන් / අංශ ප්‍රධානීන්:',
                  'Assigned Subject Officers & Section Heads:',
                  'ஒதுக்கப்பட்ட விடய உத்தியோகத்தர்கள்:'
                )}
              </span>
            </p>

            {sectionOfficers.length === 0 ? (
              <p className="text-xs text-emerald-900/65 dark:text-emerald-200/70 italic">
                {t(
                  lang,
                  'මෙම අංශයට තවමත් විශේෂිත විෂය නිලධාරියෙකු පත් කර නොමැත (ප්‍රවේශ පාලනය තුළින් පත් කළ හැක).',
                  'No dedicated Subject Officer assigned to this section yet (assign in Access Control).',
                  'இந்தப் பிரிவுக்கு இன்னும் உத்தியோகத்தர் ஒதுக்கப்படவில்லை.'
                )}
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {sectionOfficers.map((officer) => (
                  <div
                    key={officer.uid}
                    className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-white/80 dark:bg-emerald-950/65 border border-emerald-900/12 dark:border-emerald-700/40"
                  >
                    {officer.photoURL ? (
                      <img
                        src={officer.photoURL}
                        alt={officer.displayName}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-2xl object-cover border border-emerald-900/20 dark:border-emerald-600/50 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-2xl bg-emerald-900 text-amber-200 font-bold flex items-center justify-center text-sm shrink-0">
                        {(officer.displayName || 'OF').slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-emerald-950 dark:text-emerald-50 truncate">
                        {officer.displayName}
                      </p>
                      <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300 truncate">
                        {officer.designation}
                      </p>
                      <p className="text-[11px] text-emerald-900/65 dark:text-emerald-200/70 truncate">
                        {STAFF_ROLE_LABELS[officer.role][lang]}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Conditional Analytics Body: Single Program Section (03-08, 10-12), Section 09 NGOs, or Beneficiary/Executive Overview */}
      {sectionProgramAnalytics ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            <div className="rounded-2xl p-4 bg-emerald-50/90 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/70">
              <p className="text-xs font-semibold text-emerald-900/80 dark:text-emerald-200">
                {t(lang, 'මුළු වාර්තා', 'Total Records', 'மொத்த பதிவுகள்')}
              </p>
              <p className="text-3xl font-bold text-emerald-950 dark:text-emerald-50 font-mono-tabular mt-1">
                {sectionProgramAnalytics.rows.length}
              </p>
            </div>
            <div className="rounded-2xl p-4 bg-teal-50/90 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800/70">
              <p className="text-xs font-semibold text-teal-900/80 dark:text-teal-200">
                {t(lang, 'ක්‍රියාත්මකයි', 'Active', 'செயலில்')}
              </p>
              <p className="text-3xl font-bold text-teal-950 dark:text-teal-50 font-mono-tabular mt-1">
                {sectionProgramAnalytics.statusMap.active}
              </p>
            </div>
            <div className="rounded-2xl p-4 bg-sky-50/90 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800/70">
              <p className="text-xs font-semibold text-sky-900/80 dark:text-sky-200">
                {t(lang, 'තහවුරු කළ', 'Verified', 'உறுதிப்படுத்திய')}
              </p>
              <p className="text-3xl font-bold text-sky-950 dark:text-sky-50 font-mono-tabular mt-1">
                {sectionProgramAnalytics.statusMap.verified}
              </p>
            </div>
            <div className="rounded-2xl p-4 bg-amber-50/90 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/70">
              <p className="text-xs font-semibold text-amber-900/80 dark:text-amber-200">
                {t(lang, 'පරීක්ෂාවට', 'Pending', 'நிலுவையில்')}
              </p>
              <p className="text-3xl font-bold text-amber-950 dark:text-amber-50 font-mono-tabular mt-1">
                {sectionProgramAnalytics.statusMap.pending}
              </p>
            </div>
            <div className="rounded-2xl p-4 bg-purple-50/90 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800/70">
              <p className="text-xs font-semibold text-purple-900/80 dark:text-purple-200">
                {t(lang, 'සම්පූර්ණ / යොමු කළ', 'Completed / Ref', 'நிறைவு')}
              </p>
              <p className="text-3xl font-bold text-purple-950 dark:text-purple-50 font-mono-tabular mt-1">
                {sectionProgramAnalytics.statusMap.completed + sectionProgramAnalytics.statusMap.referred}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-5 glass-surface rounded-2xl p-6 space-y-4">
              <h4 className="text-sm font-bold text-emerald-950 dark:text-emerald-50">
                {t(lang, 'වසම් අනුව ව්‍යාප්තිය', 'Top GN Divisions', 'பிரிவு வாரியாக')}
              </h4>
              {sectionProgramAnalytics.topGn.length === 0 ? (
                <p className="text-xs text-emerald-900/65 dark:text-emerald-200/70">
                  {t(lang, 'මෙම අංශයට තවමත් වාර්තා ඇතුළත් කර නොමැත.', 'No records logged for this section yet.', 'பதிவுகள் இன்னும் இல்லை.')}
                </p>
              ) : (
                <div className="space-y-3">
                  {sectionProgramAnalytics.topGn.map(([gn, count]) => {
                    const max = Math.max(1, ...sectionProgramAnalytics.topGn.map((x) => x[1]));
                    return (
                      <div key={gn} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-emerald-950 dark:text-emerald-100 truncate pr-2">
                            {gn}
                          </span>
                          <span className="font-mono-tabular font-bold text-emerald-800 dark:text-emerald-300">
                            {count}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-emerald-950/10 dark:bg-emerald-900/50 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-700 dark:bg-emerald-400"
                            style={{ width: `${Math.round((count / max) * 100)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="lg:col-span-7 glass-surface rounded-2xl p-6 space-y-4">
              <h4 className="text-sm font-bold text-emerald-950 dark:text-emerald-50">
                {t(lang, 'මෑත කාලීන වාර්තා', 'Recent Section Records', 'சமீபத்திய பதிவுகள்')}
              </h4>
              {sectionProgramAnalytics.rows.length === 0 ? (
                <p className="text-xs text-emerald-900/65 dark:text-emerald-200/70">
                  {t(lang, 'මෙම අංශයට නව වාර්තා එක් කිරීමට "අංශ දත්ත විවෘත කරන්න" ක්ලික් කරන්න.', 'Click "Open Section Records" above to add or import data.', 'தரவுகளைச் சேர்க்க மேலே உள்ள பொத்தானை அழுத்தவும்.')}
                </p>
              ) : (
                <div className="divide-y divide-emerald-900/10 dark:divide-emerald-800/40 text-xs">
                  {sectionProgramAnalytics.rows.slice(0, 6).map((r) => (
                    <div key={r.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-emerald-950 dark:text-emerald-50 truncate">
                          {r.beneficiaryOrEntityName}
                        </p>
                        <p className="text-[11px] text-emerald-900/70 dark:text-emerald-200/75 truncate">
                          {r.gnDivision} · {r.programDetail}
                        </p>
                      </div>
                      <span className="font-mono-tabular font-semibold text-emerald-800 dark:text-emerald-300 shrink-0">
                        {r.amountOrMetric}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      ) : activeSectionFilter === '09' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {(Object.keys(VOLUNTARY_ORG_SCOPES) as (keyof typeof VOLUNTARY_ORG_SCOPES)[]).map((sc) => {
            const count = voluntaryOrgs.filter((o) => o.registrationScope === sc).length;
            return (
              <div
                key={sc}
                className="glass-surface rounded-2xl p-5 border border-indigo-200/80 dark:border-indigo-800/50 space-y-2"
              >
                <p className="text-xs font-semibold text-indigo-900 dark:text-indigo-200">
                  {lang === 'si'
                    ? VOLUNTARY_ORG_SCOPES[sc].authoritySi
                    : lang === 'ta'
                    ? VOLUNTARY_ORG_SCOPES[sc].authorityTa
                    : VOLUNTARY_ORG_SCOPES[sc].authorityEn}
                </p>
                <p className="text-3xl font-bold font-mono-tabular text-emerald-950 dark:text-emerald-50">
                  {count}
                </p>
                <p className="text-[11px] text-emerald-900/65 dark:text-emerald-200/75">
                  {lang === 'si' ? VOLUNTARY_ORG_SCOPES[sc].si : VOLUNTARY_ORG_SCOPES[sc].en}
                </p>
              </div>
            );
          })}
        </div>
      ) : (
        <>
          {/* KPI Pastel Grid for 01, 02, or Overview */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {(activeSectionFilter === 'all' || activeSectionFilter === '01') && (
              <button
                type="button"
                onClick={() => onNavigateTab('registry')}
                className="text-left rounded-2xl p-5 bg-emerald-50/90 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800/60 hover:border-emerald-400 transition-colors flex flex-col justify-between gap-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-emerald-900/80 dark:text-emerald-200">
                    {t(lang, 'ආබාධිත පුද්ගලයන්', 'Disabled Citizens', 'மாற்றுத்திறனாளிகள்')}
                  </span>
                  <Accessibility className="w-5 h-5 text-emerald-700 dark:text-emerald-300" />
                </div>
                <div>
                  <p className="text-3xl font-bold text-emerald-950 dark:text-emerald-50 font-mono-tabular">
                    {analytics.disabledCount}
                  </p>
                  <p className="text-xs text-emerald-800/75 dark:text-emerald-300/80 mt-1">
                    {t(lang, 'මුළු ලියාපදිංචි', 'Registered in registry', 'பதிவு செய்யப்பட்டோர்')}
                  </p>
                </div>
              </button>
            )}

            {(activeSectionFilter === 'all' || activeSectionFilter === '02') && (
              <button
                type="button"
                onClick={() => onNavigateTab('registry')}
                className="text-left rounded-2xl p-5 bg-teal-50/90 dark:bg-teal-950/60 border border-teal-200/80 dark:border-teal-800/60 hover:border-teal-400 transition-colors flex flex-col justify-between gap-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-teal-900/80 dark:text-teal-200">
                    {t(lang, 'වැඩිහිටි පුද්ගලයන්', 'Elderly Citizens', 'முதியோர்கள்')}
                  </span>
                  <Users className="w-5 h-5 text-teal-700 dark:text-teal-300" />
                </div>
                <div>
                  <p className="text-3xl font-bold text-teal-950 dark:text-teal-50 font-mono-tabular">
                    {analytics.elderlyCount}
                  </p>
                  <p className="text-xs text-teal-800/75 dark:text-teal-300/80 mt-1 font-mono-tabular">
                    {t(lang, `වයස 70+: ${analytics.senior70Plus}`, `Age 70+: ${analytics.senior70Plus}`, `வயது 70+: ${analytics.senior70Plus}`)}
                  </p>
                </div>
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigateTab('welfare', 'allowance')}
              className="text-left rounded-2xl p-5 bg-amber-50/90 dark:bg-amber-950/50 border border-amber-200/80 dark:border-amber-800/60 hover:border-amber-400 transition-colors flex flex-col justify-between gap-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-amber-900/80 dark:text-amber-200">
                  {t(lang, 'දීමනා ලබාදීම', 'Allowances', 'கொடுப்பனவுகள்')}
                </span>
                <Banknote className="w-5 h-5 text-amber-700 dark:text-amber-300" />
              </div>
              <div>
                <p className="text-3xl font-bold text-amber-950 dark:text-amber-50 font-mono-tabular">
                  {analytics.allowancesCount}
                </p>
                <p className="text-xs text-amber-900/75 dark:text-amber-200/80 mt-1 font-mono-tabular">
                  Rs. {analytics.totalAllowanceRs.toLocaleString()}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('welfare', 'equipment')}
              className="text-left rounded-2xl p-5 bg-sky-50/90 dark:bg-sky-950/50 border border-sky-200/80 dark:border-sky-800/60 hover:border-sky-400 transition-colors flex flex-col justify-between gap-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-sky-900/80 dark:text-sky-200">
                  {t(lang, 'උපකරණ ලබාදීම', 'Assistive Equipment', 'உபகரணங்கள்')}
                </span>
                <Package className="w-5 h-5 text-sky-700 dark:text-sky-300" />
              </div>
              <div>
                <p className="text-3xl font-bold text-sky-950 dark:text-sky-50 font-mono-tabular">
                  {analytics.equipmentCount}
                </p>
                <p className="text-xs text-sky-900/75 dark:text-sky-200/80 mt-1">
                  {t(lang, 'රෝද පුටු, කිහිලිකරු ආදිය', 'Wheelchairs, aids & kits', 'சக்கர நாற்காலி & உபகரணங்கள்')}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('welfare', 'housing_aid')}
              className="text-left rounded-2xl p-5 bg-rose-50/85 dark:bg-rose-950/50 border border-rose-200/80 dark:border-rose-800/60 hover:border-rose-400 transition-colors flex flex-col justify-between gap-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-rose-900/80 dark:text-rose-200">
                  {t(lang, 'නිවාස ආධාර', 'Housing Aid', 'வீட்டுவசதி')}
                </span>
                <Home className="w-5 h-5 text-rose-700 dark:text-rose-300" />
              </div>
              <div>
                <p className="text-3xl font-bold text-rose-950 dark:text-rose-50 font-mono-tabular">
                  {analytics.housingCount}
                </p>
                <p className="text-xs text-rose-900/75 dark:text-rose-200/80 mt-1 font-mono-tabular">
                  Rs. {analytics.totalHousingRs.toLocaleString()}
                </p>
              </div>
            </button>
          </div>

          {/* Analytical Breakdown Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-6 glass-surface rounded-2xl p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-emerald-950 dark:text-emerald-50">
                    {t(lang, 'ආබාධිත භාවය අනුව වර්ගීකරණය', 'Disability & Category Distribution', 'வகை வாரியான பகுப்பாய்வு')}
                  </h3>
                  <p className="text-xs text-emerald-900/65 dark:text-emerald-200/75">
                    {t(lang, 'ලියාපදිංචි පුද්ගලයන්ගේ සැබෑ දත්ත විශ්ලේෂණය', 'Live breakdown from beneficiary register', 'நேரடிப் பதிவு பகுப்பாய்வு')}
                  </p>
                </div>
                <span className="text-xs font-mono-tabular text-emerald-800 dark:text-emerald-300 font-semibold">
                  {analytics.activeBensCount} {t(lang, 'දෙනෙක්', 'total', 'மொத்தம்')}
                </span>
              </div>

              {analytics.disabilityBreakdown.length === 0 ? (
                <div className="py-10 text-center text-sm text-emerald-900/65 dark:text-emerald-200/75 space-y-3">
                  <p>
                    {t(
                      lang,
                      'දත්ත විශ්ලේෂණය කිරීමට ප්‍රතිලාභීන් ඇතුළත් කරන්න හෝ Google Sheet සම්බන්ධ කරන්න.',
                      'Add beneficiaries or import your Google Sheet to view analytics.',
                      'பகுப்பாய்வைப் பார்க்க தரவைச் சேர்க்கவும் அல்லது Google Sheet இணைக்கவும்.'
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('sheets')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-900 dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-800 transition-colors"
                  >
                    <span>{t(lang, 'Google Sheet සම්බන්ධ කරන්න', 'Connect Google Sheet', 'Sheet இணைக்க')}</span>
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
                          <span className="font-medium text-emerald-950 dark:text-emerald-100 truncate pr-3">
                            {label}
                          </span>
                          <span className="font-mono-tabular font-semibold text-emerald-800 dark:text-emerald-300 shrink-0">
                            {count}
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-emerald-950/8 dark:bg-emerald-900/50 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-emerald-800 to-emerald-500 dark:from-emerald-500 dark:to-teal-300 transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="lg:col-span-6 glass-surface rounded-2xl p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-emerald-950 dark:text-emerald-50">
                    {t(lang, 'ග්‍රාම නිලධාරී වසම් අනුව ව්‍යාප්තිය', 'Grama Niladhari Division Coverage', 'கிராம சேவகர் பிரிவு பரவல்')}
                  </h3>
                  <p className="text-xs text-emerald-900/65 dark:text-emerald-200/75">
                    {t(lang, 'ප්‍රාදේශීය ලේකම් කොට්ඨාසයේ ඉහළම වසම්', 'Top divisions by registered cases', 'அதிக பதிவுகள் கொண்ட பிரிவுகள்')}
                  </p>
                </div>
                <span className="text-xs font-mono-tabular text-emerald-800 dark:text-emerald-300 font-semibold">
                  {analytics.gnBreakdown.length} {t(lang, 'වසම්', 'divisions', 'பிரிவுகள்')}
                </span>
              </div>

              {analytics.gnBreakdown.length === 0 ? (
                <div className="py-10 text-center text-sm text-emerald-900/65 dark:text-emerald-200/75">
                  {t(lang, 'තවමත් වසම් දත්ත නොමැත.', 'No division records loaded yet.', 'தரவுகள் இன்னும் இல்லை.')}
                </div>
              ) : (
                <div className="space-y-3.5">
                  {analytics.gnBreakdown.map(([gn, count]) => {
                    const pct = Math.round((count / maxGn) * 100);
                    return (
                      <div key={gn} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-emerald-950 dark:text-emerald-100 truncate pr-3">
                            {gn}
                          </span>
                          <span className="font-mono-tabular font-semibold text-teal-800 dark:text-teal-300 shrink-0">
                            {count}
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-teal-950/8 dark:bg-teal-900/50 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-teal-700 to-emerald-400 dark:from-teal-500 dark:to-emerald-300 transition-all duration-300"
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

          {/* Demographics & Voluntary Orgs Summary */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <section className="glass-surface rounded-2xl p-6 space-y-4">
              <h3 className="text-sm font-bold text-emerald-950 dark:text-emerald-50">
                {t(lang, 'ස්ත්‍රී / පුරුෂ අනුපාතය', 'Gender Breakdown', 'பாலினப் பகுப்பாய்வு')}
              </h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-xl bg-emerald-50/80 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-800/60 p-4">
                  <p className="text-xs text-emerald-800 dark:text-emerald-300">
                    {t(lang, 'පුරුෂ (Male)', 'Male', 'ஆண்')}
                  </p>
                  <p className="text-2xl font-bold text-emerald-950 dark:text-emerald-50 font-mono-tabular mt-1">
                    {analytics.male}
                  </p>
                </div>
                <div className="rounded-xl bg-teal-50/80 dark:bg-teal-950/60 border border-teal-200/70 dark:border-teal-800/60 p-4">
                  <p className="text-xs text-teal-800 dark:text-teal-300">
                    {t(lang, 'ස්ත්‍රී (Female)', 'Female', 'பெண்')}
                  </p>
                  <p className="text-2xl font-bold text-teal-950 dark:text-teal-50 font-mono-tabular mt-1">
                    {analytics.female}
                  </p>
                </div>
              </div>
            </section>

            <section className="glass-surface rounded-2xl p-6 space-y-4">
              <h3 className="text-sm font-bold text-emerald-950 dark:text-emerald-50">
                {t(lang, 'වයස් කාණ්ඩ විශ්ලේෂණය', 'Age Demographics', 'வயதுப் பகுப்பாய்வு')}
              </h3>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-white/70 dark:bg-emerald-950/60 border border-emerald-900/10 dark:border-emerald-700/40">
                  <span className="text-emerald-900/75 dark:text-emerald-200/80">0–17 yrs</span>
                  <span className="font-mono-tabular font-bold text-emerald-950 dark:text-emerald-50">
                    {analytics.youth}
                  </span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-white/70 dark:bg-emerald-950/60 border border-emerald-900/10 dark:border-emerald-700/40">
                  <span className="text-emerald-900/75 dark:text-emerald-200/80">18–59 yrs</span>
                  <span className="font-mono-tabular font-bold text-emerald-950 dark:text-emerald-50">
                    {analytics.adult}
                  </span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-white/70 dark:bg-emerald-950/60 border border-emerald-900/10 dark:border-emerald-700/40">
                  <span className="text-emerald-900/75 dark:text-emerald-200/80">60–69 yrs</span>
                  <span className="font-mono-tabular font-bold text-emerald-950 dark:text-emerald-50">
                    {analytics.preSenior}
                  </span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-amber-50/90 dark:bg-amber-950/50 border border-amber-200/80 dark:border-amber-800/60">
                  <span className="text-amber-900 dark:text-amber-200 font-medium">70+ yrs</span>
                  <span className="font-mono-tabular font-bold text-amber-950 dark:text-amber-50">
                    {analytics.senior70Plus}
                  </span>
                </div>
              </div>
            </section>

            <section className="glass-surface rounded-2xl p-6 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-sm font-bold text-emerald-950 dark:text-emerald-50">
                    {t(lang, 'ස්වේච්ඡා සංවිධාන (Act 1980/31)', 'Voluntary Orgs (NGOs)', 'தொண்டு அமைப்புகள்')}
                  </h3>
                  <p className="text-xs text-emerald-900/65 dark:text-emerald-200/75 mt-0.5">
                    {t(lang, 'ලියාපදිංචි සංවිධාන සහ Circular 06', 'Registered NGOs & annual audits', 'பதிவு மற்றும் வருடாந்த தணிக்கை')}
                  </p>
                </div>
                <Building2 className="w-5 h-5 text-emerald-700 dark:text-emerald-300" />
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-3xl font-bold text-emerald-950 dark:text-emerald-50 font-mono-tabular">
                  {voluntaryOrgs.length}
                </span>
                {(isExecutiveOversight || assignedSections.includes('09')) && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('orgs')}
                    className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:underline inline-flex items-center gap-1"
                  >
                    <span>{t(lang, 'සංවිධාන බලන්න', 'Open NGO Registry', 'அமைப்புகளைத் திற')}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </section>
          </div>
        </>
      )}

      {/* Accessible Section Directory Grid with Assigned Officer Avatars */}
      <section className="glass-surface rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-emerald-950 dark:text-emerald-50">
              {isExecutiveOversight
                ? t(
                    lang,
                    'මාතර කඩවත්සතර ප්‍රාදේශීය ලේකම් කාර්යාලයේ සමාජ සේවා අංශ 12',
                    'Matara Kadawathsathara DS — All 12 Social Service Divisions',
                    'மாத்தறை கடவத் சதர பிரதேச செயலகம் — 12 பிரிவுகள்'
                  )
                : t(
                    lang,
                    'ඔබට අවසර ඇති සමාජ සේවා අංශ',
                    'Your Assigned Social Service Divisions',
                    'உங்களுக்கு ஒதுக்கப்பட்ட பிரிவுகள்'
                  )}
            </h3>
            <p className="text-xs text-emerald-900/65 dark:text-emerald-200/75">
              {t(
                lang,
                'එක් එක් අංශයේ වාර්තා සහ පත් කළ නිලධාරීන් බැලීමට ක්ලික් කරන්න.',
                'Select any division to view its analytics, assigned officers, or open its records.',
                'பகுப்பாய்வு மற்றும் உத்தியோகத்தர்களைப் பார்க்க பிரிவைத் தேர்ந்தெடுக்கவும்.'
              )}
            </p>
          </div>
          <HeartHandshake className="w-5 h-5 text-emerald-700 dark:text-emerald-300" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
          {accessibleSections.map((sec) => {
            const count = getCountForSection(sec.id);
            const officers = getOfficersForSection(sec.id);
            const sheetDocKey =
              sec.id === '01' || sec.id === '02' ? 'sheet_config' : `section_${sec.id}`;
            const hasSheet = Boolean(
              allSheetSettings[sheetDocKey]?.spreadsheetId ||
                allSheetSettings[sheetDocKey]?.appsScriptUrl
            );

            return (
              <div
                key={sec.id}
                className={`rounded-2xl p-4 border transition-colors flex flex-col justify-between gap-3 ${sec.pastelBg} ${sec.pastelBorder}`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular font-bold text-emerald-900 dark:text-emerald-200">
                      {sec.id} · {count}
                    </span>
                    {hasSheet && (
                      <span
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300"
                        title="Google Sheet Connected"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        Sheet
                      </span>
                    )}
                  </div>
                  <p className="font-bold text-sm text-emerald-950 dark:text-emerald-50">
                    {lang === 'si' ? sec.labelSi : lang === 'ta' ? sec.labelTa : sec.labelEn}
                  </p>
                </div>

                {/* Officer Avatars Preview */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-emerald-900/10 dark:border-emerald-700/40">
                  <div className="flex items-center gap-2 min-w-0">
                    {officers.length > 0 ? (
                      <>
                        <div className="flex -space-x-2 shrink-0">
                          {officers.slice(0, 3).map((off) =>
                            off.photoURL ? (
                              <img
                                key={off.uid}
                                src={off.photoURL}
                                alt={off.displayName}
                                referrerPolicy="no-referrer"
                                className="w-7 h-7 rounded-full object-cover ring-2 ring-white dark:ring-emerald-950"
                              />
                            ) : (
                              <div
                                key={off.uid}
                                className="w-7 h-7 rounded-full bg-emerald-900 text-amber-200 text-[10px] font-bold flex items-center justify-center ring-2 ring-white dark:ring-emerald-950"
                              >
                                {(off.displayName || 'O').slice(0, 2).toUpperCase()}
                              </div>
                            )
                          )}
                        </div>
                        <span className="text-[11px] font-medium text-emerald-900/80 dark:text-emerald-200/85 truncate">
                          {officers[0].displayName}
                          {officers.length > 1 ? ` +${officers.length - 1}` : ''}
                        </span>
                      </>
                    ) : (
                      <span className="text-[11px] text-emerald-900/55 dark:text-emerald-200/60">
                        {t(lang, 'නිලධාරීන් පත් කර නැත', 'Unassigned', 'ஒதுக்கப்படவில்லை')}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelectedSection(sec.id)}
                      className="px-2.5 py-1 rounded-lg bg-white/80 dark:bg-emerald-950/70 border border-emerald-900/15 dark:border-emerald-700/50 text-[11px] font-semibold text-emerald-950 dark:text-emerald-100 hover:bg-white"
                    >
                      {t(lang, 'විශ්ලේෂණ', 'Stats', 'பகுப்பாய்வு')}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigateTab(sec.targetTab, undefined, sec.programModule)
                      }
                      className="px-2.5 py-1 rounded-lg bg-emerald-900 dark:bg-emerald-600 text-[11px] font-semibold text-white hover:bg-emerald-800"
                    >
                      {t(lang, 'විවෘත', 'Open', 'திற')}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
