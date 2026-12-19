import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  HeartHandshake,
  LayoutGrid,
  ShieldCheck,
  UserCircle2,
  Users,
} from 'lucide-react';
import {
  AppLanguage,
  SectionId,
  SectionSchema,
  StaffMember,
  SubjectRecord,
  SubSectionId,
  WorkspaceSectionId,
} from '../types';
import {
  getCombinedSubSections,
  getSectionLabel,
  SERVICE_SECTIONS_16,
} from '../utils/sriLankaUtils';
import { t } from '../utils/i18n';
import {
  BranchAccessManager,
  ProvisionOfficerPayload,
  StaffUpdatePayload,
} from './BranchAccessManager';

interface SocialServicesBranchViewProps {
  assignedSections: SectionId[];
  assignedSubSections: SubSectionId[];
  isExecutiveOversight: boolean;
  canManageAccess: boolean;
  canAccessRegistry: boolean;
  canAccessWelfare: boolean;
  canAccessOrgs: boolean;
  schemas: Record<string, SectionSchema>;
  records: SubjectRecord[];
  staffMembers: StaffMember[];
  lang: AppLanguage;
  onOpenSection: (sectionId: WorkspaceSectionId, subSectionId?: SubSectionId) => void;
  onOpenLegacyView: (view: 'registry' | 'welfare' | 'orgs') => void;
  onUpdateStaff: (uid: string, updates: StaffUpdatePayload) => Promise<void>;
  onProvisionOfficer: (params: ProvisionOfficerPayload) => Promise<void>;
}

export const SocialServicesBranchView: React.FC<SocialServicesBranchViewProps> = ({
  assignedSections,
  assignedSubSections,
  isExecutiveOversight,
  canManageAccess,
  canAccessRegistry,
  canAccessWelfare,
  canAccessOrgs,
  schemas,
  records,
  staffMembers,
  lang,
  onOpenSection,
  onOpenLegacyView,
  onUpdateStaff,
  onProvisionOfficer,
}) => {
  const [activeTab, setActiveTab] = useState<'subjects' | 'access'>('subjects');

  const visibleSections = useMemo(() => {
    if (isExecutiveOversight) return SERVICE_SECTIONS_16;
    return SERVICE_SECTIONS_16.filter(
      (s) =>
        assignedSections.includes(s.id as SectionId) ||
        s.subSections.some((sub) => assignedSubSections.includes(sub.id))
    );
  }, [isExecutiveOversight, assignedSections, assignedSubSections]);

  const cards = useMemo(() => {
    return visibleSections.map((sec) => {
      const secRecs = records.filter((r) => r.sectionId === sec.id);
      const totalVal = secRecs.reduce((sum, r) => sum + (Number(r.numericValue) || 0), 0);
      const officers = staffMembers.filter(
        (st) =>
          st.status === 'active' &&
          ((Array.isArray(st.assignedSections) && st.assignedSections.includes(sec.id as SectionId)) ||
            sec.subSections.some((sub) => st.assignedSubSections?.includes(sub.id)))
      );
      const allSubs = getCombinedSubSections(sec.id, schemas, lang);
      const visibleSubs = isExecutiveOversight
        ? allSubs
        : allSubs.filter((sub) => sub.isCustomSubSection || assignedSubSections.includes(sub.id));
      return { sec, recordsCount: secRecs.length, totalVal, officers, visibleSubs };
    });
  }, [visibleSections, records, staffMembers, schemas, lang, isExecutiveOversight, assignedSubSections]);

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <section className="rounded-2xl p-5 bg-teal-100/90 dark:bg-teal-950/70 border-2 border-teal-300 dark:border-teal-700 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <span className="inline-block font-mono-tabular text-[11px] font-extrabold px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-teal-300 dark:border-teal-700 text-teal-900 dark:text-teal-200 mb-1">
              09
            </span>
            <h2 className="text-xl sm:text-2xl font-display font-extrabold text-slate-950 dark:text-white">
              {t(lang, 'සමාජ සේවා අංශය (Social Services)', '09. Social Services Division', '09. சமூக சேவைப் பிரிவு')}
            </h2>
            <p className="text-xs text-slate-700 dark:text-slate-200 mt-1">
              {t(
                lang,
                'ප්‍රධාන විෂය කොටස් 16, ප්‍රතිලාභී ලේඛනය, ආධාර හා උපකරණ, ස්වේච්ඡා සංවිධාන සහ නිලධාරී ප්‍රවේශ පාලනය.',
                'All 16 Social Services subject sections, Beneficiary Registry, Welfare Aid, Voluntary Orgs, and Officer Access.',
                '16 சமூக சேவைப் பிரிவுகள், பயனாளிகள், நலன்புரி மற்றும் அணுகல் கட்டுப்பாடு.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canAccessRegistry && (
              <button
                type="button"
                onClick={() => onOpenLegacyView('registry')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-teal-300 dark:border-teal-700 text-xs font-bold text-slate-900 dark:text-white hover:bg-teal-50 cursor-pointer"
              >
                <Users className="w-4 h-4 text-teal-700 dark:text-teal-300" />
                <span>{t(lang, 'ප්‍රතිලාභී ලේඛනය (66 GN)', 'Beneficiaries (66 GN)', 'பயனாளிகள்')}</span>
              </button>
            )}
            {canAccessWelfare && (
              <button
                type="button"
                onClick={() => onOpenLegacyView('welfare')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-teal-300 dark:border-teal-700 text-xs font-bold text-slate-900 dark:text-white hover:bg-teal-50 cursor-pointer"
              >
                <HeartHandshake className="w-4 h-4 text-rose-600 dark:text-rose-300" />
                <span>{t(lang, 'ආධාර සහ උපකරණ', 'Welfare Aid', 'நலன்புரி')}</span>
              </button>
            )}
            {canAccessOrgs && (
              <button
                type="button"
                onClick={() => onOpenLegacyView('orgs')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-teal-300 dark:border-teal-700 text-xs font-bold text-slate-900 dark:text-white hover:bg-teal-50 cursor-pointer"
              >
                <Building2 className="w-4 h-4 text-purple-700 dark:text-purple-300" />
                <span>{t(lang, 'ස්වේච්ඡා සංවිධාන (14c)', 'Voluntary Orgs (14c)', 'தொண்டு அமைப்புகள்')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Workspace Tab Toggle */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-teal-300/70 dark:border-teal-700">
          <button
            type="button"
            onClick={() => setActiveTab('subjects')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              activeTab === 'subjects'
                ? 'bg-purple-700 text-white'
                : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-teal-300 dark:border-teal-700'
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            <span>{t(lang, `විෂය කොටස් (${cards.length})`, `Subject Sections (${cards.length})`, `பிரிவுகள் (${cards.length})`)}</span>
          </button>

          {canManageAccess && (
            <button
              type="button"
              onClick={() => setActiveTab('access')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                activeTab === 'access'
                  ? 'bg-purple-700 text-white'
                  : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-teal-300 dark:border-teal-700'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {t(
                  lang,
                  'නිලධාරීන්, Excel Bulk Upload & අංශ ප්‍රධානී',
                  'Officers, Excel Bulk Upload & Section Heads',
                  'உத்தியோகத்தர் & அணுகல்'
                )}
              </span>
            </button>
          )}
        </div>
      </section>

      {activeTab === 'access' && canManageAccess ? (
        <BranchAccessManager
          mode="social_services"
          branchLabel={t(lang, '09. සමාජ සේවා අංශය', '09. Social Services Division', '09. சமூக சேவைப் பிரிவு')}
          staffMembers={staffMembers}
          lang={lang}
          onUpdateStaff={onUpdateStaff}
          onProvisionOfficer={onProvisionOfficer}
        />
      ) : cards.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-8 text-center text-xs text-slate-500">
          {t(
            lang,
            'ඔබට තවම සමාජ සේවා විෂය කොටස් පවරා නොමැත.',
            'No Social Services sections have been assigned to you yet.',
            'உங்களுக்கு இன்னும் சமூக சேவைப் பிரிவுகள் ஒதுக்கப்படவில்லை.'
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {cards.map(({ sec, recordsCount, totalVal, officers, visibleSubs }) => (
            <div
              key={sec.id}
              className={`rounded-2xl p-4 border-2 ${sec.pastelBg} ${sec.pastelBorder} flex flex-col justify-between gap-3 transition-colors hover:border-purple-600`}
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenSection(sec.id)}
                    className="flex-1 min-w-0 text-left font-bold text-sm text-slate-950 dark:text-white hover:underline leading-snug group cursor-pointer"
                  >
                    <span>{getSectionLabel(sec, lang)}</span>
                    <ArrowRight className="w-3.5 h-3.5 inline-block ml-1.5 -mt-0.5 align-middle opacity-75 group-hover:translate-x-0.5 transition-transform" />
                  </button>
                  <span className="font-mono-tabular text-xs font-extrabold text-slate-950 dark:text-white bg-white dark:bg-slate-900 px-2 py-0.5 rounded-md shrink-0 border border-slate-200 dark:border-slate-700">
                    {recordsCount}
                  </span>
                </div>

                {totalVal > 0 && (
                  <p className="text-[11px] font-mono-tabular text-slate-700 dark:text-slate-200">
                    {t(lang, 'මුළු අගය:', 'Total Value:', 'மொத்த மதிப்பு:')} Rs. {totalVal.toLocaleString()}
                  </p>
                )}

                {visibleSubs.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {visibleSubs.slice(0, 6).map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => onOpenSection(sec.id, sub.id)}
                        className="px-2 py-0.5 rounded-md border text-[10px] font-semibold max-w-[140px] truncate bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 hover:bg-purple-50 cursor-pointer"
                        title={sub.label}
                      >
                        {sub.isCustomSubSection ? sub.label : sub.id}
                      </button>
                    ))}
                    {visibleSubs.length > 6 && (
                      <button
                        type="button"
                        onClick={() => onOpenSection(sec.id)}
                        className="px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        +{visibleSubs.length - 6} {t(lang, 'තවත්', 'more', 'மேலும்')}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {officers.length > 0 && (
                <div className="pt-2 border-t border-slate-900/10 dark:border-white/10 flex flex-wrap gap-2">
                  {officers.slice(0, 3).map((off) => (
                    <div key={off.uid} className="inline-flex items-center gap-1.5 max-w-[150px]">
                      {off.photoURL ? (
                        <img
                          src={off.photoURL}
                          alt={off.displayName}
                          referrerPolicy="no-referrer"
                          className="w-6 h-6 rounded-md object-cover border border-slate-300 dark:border-slate-600 shrink-0"
                        />
                      ) : (
                        <UserCircle2 className="w-5 h-5 text-slate-600 dark:text-slate-300 shrink-0" />
                      )}
                      <span className="text-[10px] font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {off.displayName}
                      </span>
                    </div>
                  ))}
                  {officers.length > 3 && (
                    <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 self-center">
                      +{officers.length - 3}
                    </span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
