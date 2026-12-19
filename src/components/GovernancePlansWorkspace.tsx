import React, { useMemo, useState } from 'react';
import {
  Check,
  Columns3,
  Download,
  Edit3,
  Eraser,
  FileSpreadsheet,
  FileText,
  Layers,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AppLanguage,
  GovernanceModuleId,
  GovernancePlanRecord,
  GovernancePlanStatus,
  SectionFieldDefinition,
  SectionId,
  SectionSchema,
  SubSectionId,
} from '../types';
import { GovernancePlanInput, ResolvedIdentity } from '../services/firestoreService';
import { GOVERNANCE_MODULE_TEMPLATES } from '../utils/dsGovernanceTemplates';
import {
  exportRowsToExcelXlsx,
  exportRowsToWordDoc,
  ParsedDocumentResult,
  parseUploadedExcelOrWordFile,
} from '../utils/exportAndExcelUtils';
import { DS_DIVISIONS } from '../utils/sriLankaUtils';
import { t } from '../utils/i18n';
import { ConfirmDialog } from './ConfirmDialog';
import { SriLankaEmblem } from './SriLankaEmblem';

interface GovernancePlansWorkspaceProps {
  moduleId: GovernanceModuleId;
  records: GovernancePlanRecord[];
  sectionSchemas: Record<string, SectionSchema>;
  identity: ResolvedIdentity;
  currentUserUid: string;
  lang: AppLanguage;
  onSwitchModule: (nextModuleId: GovernanceModuleId) => void;
  onSaveColumns: (moduleId: GovernanceModuleId, columns: SectionFieldDefinition[]) => Promise<void>;
  onCreate: (input: GovernancePlanInput) => Promise<void>;
  onBatchCreate: (rows: GovernancePlanInput[], sourceLabel: string) => Promise<number>;
  onUpdate: (id: string, input: Partial<GovernancePlanInput>) => Promise<void>;
  onDelete: (record: GovernancePlanRecord) => Promise<void>;
  onBatchDelete: (ids: string[]) => Promise<number>;
}

const PLAN_YEAR_OPTIONS = ['2024', '2025', '2026', '2027', '2025-2029'];

const HR_TABS: GovernanceModuleId[] = ['hr_plan_cadre', 'hr_plan_3d_gap', 'hr_plan_priority'];

const STATUS_META: Record<
  GovernancePlanStatus,
  { si: string; en: string; ta: string; badgeCls: string }
> = {
  draft: {
    si: 'කෙටුම්පත',
    en: 'Draft',
    ta: 'வரைவு',
    badgeCls: 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-600',
  },
  submitted: {
    si: 'ඉදිරිපත් කළ',
    en: 'Submitted',
    ta: 'சமர்ப்பிக்கப்பட்டது',
    badgeCls: 'bg-sky-100 text-sky-900 dark:bg-sky-900/60 dark:text-sky-100 border-sky-300 dark:border-sky-600',
  },
  approved: {
    si: 'අනුමත',
    en: 'Approved',
    ta: 'அங்கீகரிக்கப்பட்டது',
    badgeCls: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/60 dark:text-emerald-100 border-emerald-300 dark:border-emerald-600',
  },
  final: {
    si: 'අවසන් ප්‍රකාශිත',
    en: 'Final',
    ta: 'இறுதி',
    badgeCls: 'bg-violet-100 text-violet-900 dark:bg-violet-900/60 dark:text-violet-100 border-violet-300 dark:border-violet-600',
  },
};

function sanitizeTitle(raw: string): string {
  const clean = (raw || '').trim();
  return (clean || 'Untitled Entry').slice(0, 200);
}

function sanitizeFieldKey(raw: string, idx: number): string {
  const ascii = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return (ascii || `field_${idx + 1}`).slice(0, 64);
}

export const GovernancePlansWorkspace: React.FC<GovernancePlansWorkspaceProps> = ({
  moduleId,
  records,
  sectionSchemas,
  identity,
  currentUserUid,
  lang,
  onSwitchModule,
  onSaveColumns,
  onCreate,
  onBatchCreate,
  onUpdate,
  onDelete,
  onBatchDelete,
}) => {
  const template = GOVERNANCE_MODULE_TEMPLATES[moduleId];
  const schemaKey = `schema_GOV_${moduleId as unknown as SubSectionId}`;
  const customSchema = sectionSchemas[schemaKey];

  const activeColumns = useMemo<SectionFieldDefinition[]>(() => {
    if (customSchema && Array.isArray(customSchema.columns) && customSchema.columns.length > 0) {
      return customSchema.columns.slice(0, 40);
    }
    return template.defaultColumns.slice(0, 40);
  }, [customSchema, template]);

  const defaultYear = moduleId === 'strategic_plan' ? '2025-2029' : '2026';
  const [selectedYear, setSelectedYear] = useState<string>(defaultYear);
  const [selectedDivision, setSelectedDivision] = useState<string>('ALL');
  const [selectedSubCat, setSelectedSubCat] = useState<string>(
    template.subCategories?.[0]?.id || 'ALL'
  );
  const [searchQuery, setSearchQuery] = useState('');

  // Keep subCategory aligned when moduleId changes
  React.useEffect(() => {
    setSelectedSubCat(template.subCategories?.[0]?.id || 'ALL');
    setSelectedYear(moduleId === 'strategic_plan' ? '2025-2029' : '2026');
    setSearchQuery('');
    setToast(null);
  }, [moduleId, template.subCategories]);

  // Strict Permission Logic matching firestore.rules
  const canModifyModule = useMemo(() => {
    if (identity.isExecutiveOversight) return true;
    if (moduleId === 'resource_profile') {
      return Boolean(identity.staffProfile?.canEditResourceProfile);
    }
    if (moduleId.startsWith('hr_plan_')) {
      return (
        identity.effectiveRole === 'section_head' ||
        Boolean(identity.staffProfile?.canEditHrPlan)
      );
    }
    if (moduleId === 'post_mail' || moduleId === 'inventory' || moduleId === 'maintenance') {
      return (
        Boolean(identity.staffProfile?.canManageOfficeOps) ||
        identity.effectiveRole === 'section_head' ||
        identity.effectiveRole === 'records_officer'
      );
    }
    // action_plan, strategic_plan, activity_plan, procurement_plan -> all active officers can contribute
    return identity.isActive;
  }, [identity, moduleId]);

  const canDeleteRecord = (rec: GovernancePlanRecord): boolean => {
    if (identity.isExecutiveOversight) return true;
    if (moduleId === 'resource_profile') {
      return Boolean(identity.staffProfile?.canEditResourceProfile);
    }
    if (moduleId.startsWith('hr_plan_')) {
      return (
        identity.effectiveRole === 'section_head' ||
        Boolean(identity.staffProfile?.canEditHrPlan)
      );
    }
    if (moduleId === 'post_mail' || moduleId === 'inventory' || moduleId === 'maintenance') {
      return (
        Boolean(identity.staffProfile?.canManageOfficeOps) ||
        rec.submittedByUid === currentUserUid
      );
    }
    return (
      Boolean(identity.staffProfile?.canDeleteBeneficiary) ||
      rec.submittedByUid === currentUserUid
    );
  };

  const canEditRecord = (rec: GovernancePlanRecord): boolean => {
    if (identity.isExecutiveOversight) return true;
    if (!canModifyModule) return false;
    if (
      moduleId === 'action_plan' ||
      moduleId === 'strategic_plan' ||
      moduleId === 'activity_plan' ||
      moduleId === 'procurement_plan'
    ) {
      return (
        Boolean(identity.staffProfile?.canEditBeneficiary) ||
        rec.submittedByUid === currentUserUid ||
        identity.effectiveRole === 'section_head'
      );
    }
    return true;
  };

  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Add / Edit Row Modal
  const [showRowModal, setShowRowModal] = useState(false);
  const [editingRow, setEditingRow] = useState<GovernancePlanRecord | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formYear, setFormYear] = useState(defaultYear);
  const [formDivision, setFormDivision] = useState(
    identity.staffProfile?.staffDivision || DS_DIVISIONS[0]
  );
  const [formSubCat, setFormSubCat] = useState('');
  const [formStatus, setFormStatus] = useState<GovernancePlanStatus>('submitted');
  const [formFields, setFormFields] = useState<Record<string, string>>({});

  // Custom Column Builder Modal / Panel
  const [showColsModal, setShowColsModal] = useState(false);
  const [draftCols, setDraftCols] = useState<SectionFieldDefinition[]>([]);
  const [newColLabel, setNewColLabel] = useState('');
  const [newColType, setNewColType] = useState<'text' | 'number' | 'date'>('text');

  // Upload Excel / Word Modal
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [parsedDoc, setParsedDoc] = useState<ParsedDocumentResult | null>(null);
  const [uploadFileName, setUploadFileName] = useState('');
  const [uploadMode, setUploadMode] = useState<'append' | 'replace'>('append');
  const [adoptUploadedCols, setAdoptUploadedCols] = useState(false);
  const [uploadDivision, setUploadDivision] = useState(
    identity.staffProfile?.staffDivision || DS_DIVISIONS[0]
  );

  // Confirm dialogs & Print View
  const [confirmDeleteRow, setConfirmDeleteRow] = useState<GovernancePlanRecord | null>(null);
  const [confirmClearScope, setConfirmClearScope] = useState(false);
  const [showPrintView, setShowPrintView] = useState(false);

  const moduleRecords = useMemo(
    () => records.filter((r) => r.moduleId === moduleId),
    [records, moduleId]
  );

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return moduleRecords.filter((rec) => {
      if (selectedYear !== 'ALL' && rec.planYear !== selectedYear) return false;
      if (selectedDivision !== 'ALL' && rec.divisionName !== selectedDivision) return false;
      if (
        template.subCategories &&
        selectedSubCat !== 'ALL' &&
        (rec.subCategory || '') !== selectedSubCat
      ) {
        return false;
      }
      if (q) {
        const hay = [
          rec.titleOrItem,
          rec.divisionName,
          rec.submittedByName,
          ...Object.values(rec.fields || {}),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [moduleRecords, selectedYear, selectedDivision, selectedSubCat, template.subCategories, searchQuery]);

  const deletableInScope = useMemo(
    () => filteredRecords.filter((r) => canDeleteRecord(r)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filteredRecords, identity, currentUserUid, moduleId]
  );

  const openAddModal = () => {
    setEditingRow(null);
    setFormTitle('');
    setFormYear(selectedYear === 'ALL' ? defaultYear : selectedYear);
    setFormDivision(
      selectedDivision !== 'ALL'
        ? selectedDivision
        : identity.staffProfile?.staffDivision || DS_DIVISIONS[0]
    );
    setFormSubCat(
      template.subCategories
        ? selectedSubCat !== 'ALL'
          ? selectedSubCat
          : template.subCategories[0]?.id || ''
        : ''
    );
    setFormStatus('submitted');
    const emptyMap: Record<string, string> = {};
    activeColumns.forEach((c) => {
      emptyMap[c.key] = '';
    });
    setFormFields(emptyMap);
    setShowRowModal(true);
  };

  const openEditModal = (rec: GovernancePlanRecord) => {
    setEditingRow(rec);
    setFormTitle(rec.titleOrItem);
    setFormYear(rec.planYear || defaultYear);
    setFormDivision(rec.divisionName || DS_DIVISIONS[0]);
    setFormSubCat(rec.subCategory || '');
    setFormStatus(rec.status || 'submitted');
    const populated: Record<string, string> = {};
    activeColumns.forEach((c) => {
      populated[c.key] = rec.fields?.[c.key] ?? rec.fields?.[c.label] ?? '';
    });
    // Preserve extra keys if present
    Object.entries(rec.fields || {}).forEach(([k, v]) => {
      if (!(k in populated)) populated[k] = v;
    });
    setFormFields(populated);
    setShowRowModal(true);
  };

  const handleSaveRow = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setToast(null);
    try {
      const firstColKey = activeColumns[0]?.key;
      const derivedTitle =
        formTitle.trim() ||
        (firstColKey ? formFields[firstColKey] : '') ||
        Object.values(formFields).find((v) => v.trim()) ||
        'Entry';

      const cleanFields: Record<string, string> = {};
      Object.entries(formFields)
        .slice(0, 40)
        .forEach(([k, v]) => {
          cleanFields[k] = String(v ?? '').slice(0, 1000);
        });

      const payload: GovernancePlanInput = {
        moduleId,
        subCategory: formSubCat ? formSubCat.slice(0, 48) : '',
        planYear: (formYear || defaultYear).slice(0, 16),
        divisionName: (formDivision || DS_DIVISIONS[0]).slice(0, 120),
        titleOrItem: sanitizeTitle(derivedTitle),
        fields: cleanFields,
        status: formStatus,
      };

      if (editingRow) {
        await onUpdate(editingRow.id, payload);
        setToast({
          type: 'ok',
          text: t(lang, 'වාර්තාව යාවත්කාලීන කරන ලදී.', 'Record updated successfully.', 'பதிவு புதுப்பிக்கப்பட்டது.'),
        });
      } else {
        await onCreate(payload);
        setToast({
          type: 'ok',
          text: t(lang, 'නව දත්ත පේළිය එක් කරන ලදී.', 'New row added successfully.', 'புதிய வரிசை சேர்க்கப்பட்டது.'),
        });
      }
      setShowRowModal(false);
    } catch (err) {
      setToast({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save entry.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleLoadStarterRows = async () => {
    if (template.starterRows.length === 0) return;
    setBusy(true);
    setToast(null);
    try {
      const yearToUse = selectedYear === 'ALL' ? defaultYear : selectedYear;
      const divToUse =
        selectedDivision !== 'ALL'
          ? selectedDivision
          : identity.staffProfile?.staffDivision || DS_DIVISIONS[0];

      const relevant = template.subCategories
        ? template.starterRows.filter(
            (r) => selectedSubCat === 'ALL' || r.subCategory === selectedSubCat
          )
        : template.starterRows;
      const listToCreate = relevant.length > 0 ? relevant : template.starterRows;

      const batchPayload: GovernancePlanInput[] = listToCreate.map((row) => ({
        moduleId,
        subCategory: (row.subCategory || (selectedSubCat !== 'ALL' ? selectedSubCat : '')).slice(0, 48),
        planYear: yearToUse.slice(0, 16),
        divisionName: (row.divisionName || divToUse).slice(0, 120),
        titleOrItem: sanitizeTitle(row.titleOrItem),
        fields: row.fields,
        status: 'submitted',
      }));

      const count = await onBatchCreate(batchPayload, `${template.labelEn} Starter Rows`);
      setToast({
        type: 'ok',
        text: t(
          lang,
          `ආකෘති දත්ත පේළි ${count} ක් පූරණය කරන ලදී.`,
          `Loaded ${count} starter rows for editing.`,
          `${count} மாதிரி பதிவுகள் ஏற்றப்பட்டன.`
        ),
      });
    } catch (err) {
      setToast({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to load starter rows.',
      });
    } finally {
      setBusy(false);
    }
  };

  const openColumnsModal = () => {
    setDraftCols(activeColumns.map((c) => ({ ...c })));
    setNewColLabel('');
    setNewColType('text');
    setShowColsModal(true);
  };

  const handleAddDraftCol = () => {
    const label = newColLabel.trim();
    if (!label || draftCols.length >= 40) return;
    const key = sanitizeFieldKey(label, draftCols.length);
    setDraftCols((prev) => [...prev, { key, label, fieldType: newColType, isCustom: true }]);
    setNewColLabel('');
  };

  const handleSaveDraftCols = async () => {
    if (draftCols.length === 0) return;
    setBusy(true);
    try {
      await onSaveColumns(moduleId, draftCols.slice(0, 40));
      setShowColsModal(false);
      setToast({
        type: 'ok',
        text: t(lang, 'තීරු (Columns) සැකැස්ම සුරකින ලදී.', 'Table columns saved.', 'நெடுவரிசைகள் சேமிக்கப்பட்டன.'),
      });
    } catch (err) {
      setToast({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save columns.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setToast(null);
    try {
      const parsed = await parseUploadedExcelOrWordFile(file);
      setParsedDoc(parsed);
      setUploadFileName(file.name);
      setAdoptUploadedCols(parsed.columns.length > 0 && parsed.sourceKind === 'excel');
      setShowUploadModal(true);
    } catch (err) {
      setToast({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to read uploaded Excel/Word file.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmUpload = async () => {
    if (!parsedDoc || parsedDoc.rows.length === 0) return;
    setBusy(true);
    setToast(null);
    try {
      let colsToUse = activeColumns;
      if (adoptUploadedCols && parsedDoc.columns.length > 0) {
        colsToUse = parsedDoc.columns.slice(0, 40);
        await onSaveColumns(moduleId, colsToUse);
      }

      if (uploadMode === 'replace' && deletableInScope.length > 0) {
        await onBatchDelete(deletableInScope.map((r) => r.id));
      }

      const yearToUse = selectedYear === 'ALL' ? defaultYear : selectedYear;
      const subCatToUse = template.subCategories
        ? selectedSubCat !== 'ALL'
          ? selectedSubCat
          : template.subCategories[0]?.id || ''
        : '';

      const mappedRows: GovernancePlanInput[] = parsedDoc.rows.map((rawObj, idx) => {
        const fields: Record<string, string> = {};
        if (adoptUploadedCols) {
          colsToUse.forEach((col) => {
            fields[col.key] = String(rawObj[col.label] ?? rawObj[col.key] ?? '').slice(0, 1000);
          });
        } else {
          // Positional + label matching onto existing template columns
          const rawValues = Object.values(rawObj);
          colsToUse.forEach((col, cIdx) => {
            const direct =
              rawObj[col.label] ??
              rawObj[col.key] ??
              (cIdx < rawValues.length ? rawValues[cIdx] : '');
            fields[col.key] = String(direct ?? '').slice(0, 1000);
          });
        }
        const firstVal =
          Object.values(fields).find((v) => v.trim() !== '') ||
          Object.values(rawObj).find((v) => String(v || '').trim() !== '') ||
          `Row ${idx + 1}`;
        return {
          moduleId,
          subCategory: subCatToUse.slice(0, 48),
          planYear: yearToUse.slice(0, 16),
          divisionName: uploadDivision.slice(0, 120),
          titleOrItem: sanitizeTitle(firstVal),
          fields,
          status: 'submitted',
        };
      });

      const importedCount = await onBatchCreate(mappedRows, uploadFileName || 'Uploaded Document');
      setShowUploadModal(false);
      setParsedDoc(null);
      setToast({
        type: 'ok',
        text: t(
          lang,
          `${uploadFileName} වෙතින් දත්ත පේළි ${importedCount} ක් සාර්ථකව ඇතුළත් කරන ලදී.`,
          `Imported ${importedCount} rows from ${uploadFileName}.`,
          `${uploadFileName} இலிருந்து ${importedCount} பதிவுகள் இறக்குமதி செய்யப்பட்டன.`
        ),
      });
    } catch (err) {
      setToast({
        type: 'err',
        text: err instanceof Error ? err.message : 'Upload import failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleExportExcel = () => {
    const headers = [
      t(lang, 'වර්ෂය', 'Year', 'ஆண்டு'),
      t(lang, 'අංශය', 'Division', 'பிரிவு'),
      ...activeColumns.map((c) => c.label),
      t(lang, 'තත්ත්වය', 'Status', 'நிலை'),
      t(lang, 'යාවත්කාලීන කළේ', 'Updated By', 'புதுப்பித்தவர்'),
    ];
    const rows = filteredRecords.map((rec) => [
      rec.planYear,
      rec.divisionName,
      ...activeColumns.map((c) => rec.fields?.[c.key] ?? rec.fields?.[c.label] ?? ''),
      STATUS_META[rec.status]?.[lang] || rec.status,
      rec.submittedByName,
    ]);
    exportRowsToExcelXlsx({
      filename: `MATARA_DS_${moduleId}_${selectedYear}.xlsx`,
      sheetName: template.labelEn.slice(0, 28),
      headers,
      rows,
    });
  };

  const handleExportWord = () => {
    const headers = [
      t(lang, 'වර්ෂය', 'Year', 'ஆண்டு'),
      t(lang, 'අංශය', 'Division', 'பிரிவு'),
      ...activeColumns.map((c) => c.label),
      t(lang, 'තත්ත්වය', 'Status', 'நிலை'),
    ];
    const rows = filteredRecords.map((rec) => [
      rec.planYear,
      rec.divisionName,
      ...activeColumns.map((c) => rec.fields?.[c.key] ?? rec.fields?.[c.label] ?? ''),
      STATUS_META[rec.status]?.[lang] || rec.status,
    ]);
    exportRowsToWordDoc({
      filename: `MATARA_DS_${moduleId}_${selectedYear}.doc`,
      officeTitle: 'MATARA DS e-GOV MANAGER — මාතර කඩවත්සතර ප්‍රාදේශීය ලේකම් කාර්යාලය',
      sectionTitle: lang === 'si' ? template.labelSi : lang === 'ta' ? template.labelTa : template.labelEn,
      subtitle: `${t(lang, 'වර්ෂය', 'Year', 'ஆண்டு')}: ${selectedYear} | ${selectedDivision}`,
      headers,
      rows,
    });
  };

  return (
    <>
      <div className={showPrintView ? 'no-print space-y-5' : 'space-y-5'}>
        {/* Header Card */}
        <div className={`rounded-2xl p-5 border shadow-sm space-y-4 ${template.cardGradient} ${template.cardBorder}`}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-emerald-900/75 dark:text-emerald-200/80">
                <Layers className="w-3.5 h-3.5" />
                <span>MATARA DS e-GOV MANAGER</span>
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold text-emerald-950 dark:text-emerald-50">
                {lang === 'si' ? template.labelSi : lang === 'ta' ? template.labelTa : template.labelEn}
              </h2>
              <p className="text-xs text-emerald-900/80 dark:text-emerald-200/80 max-w-3xl">
                {lang === 'si' ? template.subtitleSi : template.subtitleEn}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowPrintView(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/90 dark:bg-emerald-950/80 border border-emerald-900/15 dark:border-emerald-400/25 text-xs font-semibold text-emerald-950 dark:text-emerald-50 hover:bg-white shadow-sm"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{t(lang, 'PDF මුද්‍රණය (A4)', 'Print / PDF', 'அச்சிடு / PDF')}</span>
              </button>
              <button
                type="button"
                onClick={handleExportWord}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/90 dark:bg-emerald-950/80 border border-emerald-900/15 dark:border-emerald-400/25 text-xs font-semibold text-blue-900 dark:text-blue-200 hover:bg-white shadow-sm"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Word (.doc)</span>
              </button>
              <button
                type="button"
                onClick={handleExportExcel}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/90 dark:bg-emerald-950/80 border border-emerald-900/15 dark:border-emerald-400/25 text-xs font-semibold text-emerald-900 dark:text-emerald-100 hover:bg-white shadow-sm"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Excel (.xlsx)</span>
              </button>
            </div>
          </div>

          {/* 3-Template Tabs when inside HR Plan */}
          {moduleId.startsWith('hr_plan_') && (
            <div className="flex flex-wrap gap-2 pt-2 border-t border-emerald-900/10 dark:border-emerald-400/15">
              {HR_TABS.map((hrId) => {
                const tpl = GOVERNANCE_MODULE_TEMPLATES[hrId];
                const active = hrId === moduleId;
                return (
                  <button
                    key={hrId}
                    type="button"
                    onClick={() => onSwitchModule(hrId)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                      active
                        ? 'bg-emerald-900 dark:bg-emerald-600 text-white border-emerald-900 shadow-sm'
                        : 'bg-white/80 dark:bg-emerald-950/70 text-emerald-950 dark:text-emerald-100 border-emerald-900/15 hover:bg-white'
                    }`}
                  >
                    {lang === 'si' ? tpl.labelSi : lang === 'ta' ? tpl.labelTa : tpl.labelEn}
                  </button>
                );
              })}
            </div>
          )}

          {/* Sub-Categories (e.g. Resource Profile 4 parts or Post Mail Inward/Outward) */}
          {template.subCategories && template.subCategories.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-2 border-t border-emerald-900/10 dark:border-emerald-400/15">
              <button
                type="button"
                onClick={() => setSelectedSubCat('ALL')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  selectedSubCat === 'ALL'
                    ? 'bg-emerald-900 dark:bg-emerald-600 text-white border-emerald-900'
                    : 'bg-white/80 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-100 border-emerald-900/15'
                }`}
              >
                {t(lang, 'සියලු කොටස්', 'All Parts', 'அனைத்தும்')} ({moduleRecords.length})
              </button>
              {template.subCategories.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setSelectedSubCat(sub.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    selectedSubCat === sub.id
                      ? 'bg-emerald-900 dark:bg-emerald-600 text-white border-emerald-900'
                      : 'bg-white/80 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-100 border-emerald-900/15'
                  }`}
                >
                  {lang === 'si' ? sub.labelSi : sub.labelEn}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Toast Notice */}
        {toast && (
          <div
            className={`rounded-2xl px-4 py-3 text-xs font-medium flex items-center justify-between gap-2 ${
              toast.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/75 border border-emerald-300 dark:border-emerald-700 text-emerald-950 dark:text-emerald-100'
                : 'bg-rose-50 dark:bg-rose-950/75 border border-rose-300 dark:border-rose-700 text-rose-900 dark:text-rose-200'
            }`}
          >
            <span>{toast.text}</span>
            <button type="button" onClick={() => setToast(null)}>
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Filter & Action Toolbar */}
        <div className="glass-surface rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
            <select
              aria-label="Year Filter"
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="px-3 py-2 rounded-xl border border-emerald-900/15 dark:border-emerald-400/20 bg-white dark:bg-emerald-950/85 text-xs font-bold text-emerald-950 dark:text-emerald-50 font-mono-tabular"
            >
              <option value="ALL">{t(lang, 'සියලු වර්ෂ', 'All Years', 'அனைத்து ஆண்டுகள்')}</option>
              {PLAN_YEAR_OPTIONS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <select
              aria-label="Division Filter"
              value={selectedDivision}
              onChange={(e) => setSelectedDivision(e.target.value)}
              className="px-3 py-2 rounded-xl border border-emerald-900/15 dark:border-emerald-400/20 bg-white dark:bg-emerald-950/85 text-xs font-semibold text-emerald-950 dark:text-emerald-50 max-w-[230px]"
            >
              <option value="ALL">{t(lang, 'සියලුම අංශ', 'All Divisions', 'அனைத்து பிரிவுகள்')}</option>
              {DS_DIVISIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-emerald-800/60 dark:text-emerald-300/60 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t(lang, 'සොයන්න...', 'Search rows...', 'தேடு...')}
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-emerald-900/15 dark:border-emerald-400/20 bg-white dark:bg-emerald-950/85 text-xs text-emerald-950 dark:text-emerald-50"
              />
            </div>
          </div>

          {canModifyModule ? (
            <div className="flex flex-wrap items-center gap-2">
              {filteredRecords.length === 0 && template.starterRows.length > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleLoadStarterRows}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shadow-sm"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{t(lang, 'ආකෘති දත්ත පූරණය', 'Load Starter Rows', 'மாதிரி தரவு ஏற்று')}</span>
                </button>
              )}

              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-900 dark:bg-emerald-600 hover:bg-emerald-800 text-white text-xs font-semibold shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t(lang, 'නව පේළියක් එක් කරන්න', 'Add Row', 'புதிய வரிசை')}</span>
              </button>

              <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold shadow-sm">
                <Upload className="w-3.5 h-3.5" />
                <span>{t(lang, 'Excel / Word Upload', 'Upload Excel / Word', 'Excel / Word பதிவேற்று')}</span>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv,.docx,.doc"
                  className="hidden"
                  onChange={handleFileSelected}
                />
              </label>

              <button
                type="button"
                onClick={openColumnsModal}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-emerald-950/80 border border-emerald-900/15 dark:border-emerald-400/25 text-xs font-semibold text-emerald-950 dark:text-emerald-100 hover:bg-emerald-50"
              >
                <Columns3 className="w-3.5 h-3.5" />
                <span>{t(lang, 'තීරු සකසන්න', 'Customize Fields', 'புலங்கள்')}</span>
              </button>

              {deletableInScope.length > 0 && (
                <button
                  type="button"
                  onClick={() => setConfirmClearScope(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-700 text-xs font-semibold text-rose-800 dark:text-rose-200 hover:bg-rose-100"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>{t(lang, 'පැරණි දත්ත මකා අලුත් කරන්න', 'Clear Old Scope', 'பழையதை அழி')}</span>
                </button>
              )}
            </div>
          ) : (
            <div className="px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300/70 dark:border-amber-700/70 text-[11px] font-semibold text-amber-900 dark:text-amber-200">
              {t(
                lang,
                'නැරඹීමට සහ PDF මුද්‍රණයට ප්‍රවේශය ඇත (සංස්කරණය සඳහා බලයලත් නිලධාරීන්ට පමණි)',
                'View & Print PDF Access Only (Editing restricted to authorized officers)',
                'பார்வை & PDF அச்சு அணுகல் மட்டும்'
              )}
            </div>
          )}
        </div>

        {/* Data Table */}
        <div className="glass-surface rounded-2xl overflow-hidden">
          {filteredRecords.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <FileSpreadsheet className="w-10 h-10 text-emerald-700/45 dark:text-emerald-300/45 mx-auto" />
              <p className="text-sm font-bold text-emerald-950 dark:text-emerald-50">
                {t(
                  lang,
                  `${selectedYear} වර්ෂය සඳහා දත්ත තවමත් ඇතුළත් කර නොමැත.`,
                  `No entries recorded for ${selectedYear} yet.`,
                  `${selectedYear} ஆம் ஆண்டுக்கு இதுவரை பதிவுகள் இல்லை.`
                )}
              </p>
              <p className="text-xs text-emerald-900/70 dark:text-emerald-200/75 max-w-lg mx-auto">
                {canModifyModule
                  ? t(
                      lang,
                      'ඉහත "නව පේළියක් එක් කරන්න", "Excel / Word Upload" හෝ "ආකෘති දත්ත පූරණය" බොත්තම් භාවිතා කර දත්ත ඇතුළත් කරන්න.',
                      'Use "Add Row", "Upload Excel / Word", or "Load Starter Rows" above to populate data.',
                      'மேலுள்ள பொத்தான்களைப் பயன்படுத்தி தரவை உள்ளிடவும்.'
                    )
                  : t(
                      lang,
                      'බලයලත් නිලධාරියෙකු විසින් දත්ත ඇතුළත් කළ පසු මෙහි දිස්වේ.',
                      'Records will appear here once updated by the assigned officer.',
                      'அதிகாரியால் புதுப்பிக்கப்பட்டதும் இங்கே தோன்றும்.'
                    )}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-emerald-950/5 dark:bg-emerald-900/35 border-b border-emerald-900/12 dark:border-emerald-400/15 text-emerald-950 dark:text-emerald-100">
                    <th className="py-3 px-3 font-bold w-10">#</th>
                    <th className="py-3 px-3 font-bold whitespace-nowrap">
                      {t(lang, 'වර්ෂය / අංශය', 'Year / Division', 'ஆண்டு / பிரிவு')}
                    </th>
                    {activeColumns.map((col) => (
                      <th key={col.key} className="py-3 px-3 font-bold min-w-[130px]">
                        {col.label}
                      </th>
                    ))}
                    <th className="py-3 px-3 font-bold whitespace-nowrap">
                      {t(lang, 'තත්ත්වය', 'Status', 'நிலை')}
                    </th>
                    <th className="py-3 px-3 font-bold text-right whitespace-nowrap">
                      {t(lang, 'ක්‍රියා', 'Actions', 'செயல்கள்')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-900/8 dark:divide-emerald-400/10">
                  {filteredRecords.map((rec, idx) => {
                    const st = STATUS_META[rec.status] || STATUS_META.submitted;
                    const allowEdit = canEditRecord(rec);
                    const allowDel = canDeleteRecord(rec);
                    return (
                      <tr key={rec.id} className="hover:bg-emerald-50/45 dark:hover:bg-emerald-900/20">
                        <td className="py-2.5 px-3 font-mono-tabular text-emerald-900/60 dark:text-emerald-300/60">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3 align-top">
                          <span className="inline-block font-mono-tabular font-bold text-emerald-900 dark:text-emerald-200">
                            {rec.planYear}
                          </span>
                          <p className="text-[11px] text-emerald-900/70 dark:text-emerald-200/75 max-w-[170px] truncate">
                            {rec.divisionName}
                          </p>
                          <p className="text-[10px] text-emerald-900/55 dark:text-emerald-300/55 truncate">
                            {rec.submittedByName}
                          </p>
                        </td>
                        {activeColumns.map((col) => {
                          const val = rec.fields?.[col.key] ?? rec.fields?.[col.label] ?? '';
                          return (
                            <td
                              key={col.key}
                              className={`py-2.5 px-3 align-top text-emerald-950 dark:text-emerald-50 whitespace-pre-wrap max-w-[260px] ${
                                col.fieldType === 'number' ? 'font-mono-tabular font-semibold' : ''
                              }`}
                            >
                              {val || '—'}
                            </td>
                          );
                        })}
                        <td className="py-2.5 px-3 align-top">
                          <span className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-bold ${st.badgeCls}`}>
                            {st[lang]}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {allowEdit && (
                              <button
                                type="button"
                                onClick={() => openEditModal(rec)}
                                className="p-1.5 rounded-lg text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50"
                                title={t(lang, 'සංස්කරණය', 'Edit', 'திருத்து')}
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {allowDel && (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteRow(rec)}
                                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                                title={t(lang, 'මකන්න', 'Delete', 'நீக்கு')}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Row Modal */}
      {showRowModal && (
        <div className="fixed inset-0 z-50 bg-emerald-950/55 backdrop-blur-sm flex items-center justify-center p-4 no-print">
          <form
            onSubmit={handleSaveRow}
            className="glass-surface max-w-2xl w-full rounded-2xl p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-emerald-900/10 dark:border-emerald-400/15 pb-3">
              <h3 className="font-bold text-base text-emerald-950 dark:text-emerald-50">
                {editingRow
                  ? t(lang, 'වැඩසටහන් / සැලසුම් පේළිය සංස්කරණය', 'Edit Record Row', 'பதிவைத் திருத்து')
                  : t(lang, 'නව දත්ත පේළියක් ඇතුළත් කරන්න', 'Add New Row', 'புதிய வரிசை சேர்க்க')}
              </h3>
              <button type="button" onClick={() => setShowRowModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-emerald-900/80 dark:text-emerald-200 mb-1">
                  {t(lang, 'වර්ෂය (Year)', 'Plan Year', 'ஆண்டு')}
                </label>
                <input
                  type="text"
                  required
                  value={formYear}
                  onChange={(e) => setFormYear(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-emerald-900/15 dark:border-emerald-400/20 bg-white dark:bg-emerald-950/85 text-xs font-mono-tabular"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-emerald-900/80 dark:text-emerald-200 mb-1">
                  {t(lang, 'අංශය (Division)', 'Division', 'பிரிவு')}
                </label>
                <select
                  value={formDivision}
                  onChange={(e) => setFormDivision(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-emerald-900/15 dark:border-emerald-400/20 bg-white dark:bg-emerald-950/85 text-xs"
                >
                  {DS_DIVISIONS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {template.subCategories && template.subCategories.length > 0 && (
                <div>
                  <label className="block text-[11px] font-semibold text-emerald-900/80 dark:text-emerald-200 mb-1">
                    {t(lang, 'උප කොටස', 'Sub-Category', 'துணைப் பிரிவு')}
                  </label>
                  <select
                    value={formSubCat}
                    onChange={(e) => setFormSubCat(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-emerald-900/15 dark:border-emerald-400/20 bg-white dark:bg-emerald-950/85 text-xs"
                  >
                    {template.subCategories.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {lang === 'si' ? sub.labelSi : sub.labelEn}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-[11px] font-semibold text-emerald-900/80 dark:text-emerald-200 mb-1">
                  {t(lang, 'තත්ත්වය (Status)', 'Status', 'நிலை')}
                </label>
                <select
                  value={formStatus}
                  onChange={(e) => setFormStatus(e.target.value as GovernancePlanStatus)}
                  className="w-full px-3 py-2 rounded-xl border border-emerald-900/15 dark:border-emerald-400/20 bg-white dark:bg-emerald-950/85 text-xs"
                >
                  {Object.entries(STATUS_META).map(([k, meta]) => (
                    <option key={k} value={k}>
                      {meta[lang]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-emerald-900/80 dark:text-emerald-200 mb-1">
                {t(lang, 'ප්‍රධාන මාතෘකාව / අයිතමය', 'Title / Summary Item (optional)', 'தலைப்பு')}
              </label>
              <input
                type="text"
                maxLength={200}
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder={t(lang, 'හිස්ව තැබුවහොත් පළමු තීරුවෙන් ස්වයංක්‍රීයව ගැනේ', 'Auto-filled from first field if blank', 'முதல் புலத்திலிருந்து பெறப்படும்')}
                className="w-full px-3 py-2 rounded-xl border border-emerald-900/15 dark:border-emerald-400/20 bg-white dark:bg-emerald-950/85 text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-emerald-900/10 dark:border-emerald-400/15">
              {activeColumns.map((col) => (
                <div key={col.key} className={col.fieldType === 'text' && col.label.length > 26 ? 'sm:col-span-2' : ''}>
                  <label className="block text-[11px] font-semibold text-emerald-900/80 dark:text-emerald-200 mb-1">
                    {col.label}
                  </label>
                  {col.fieldType === 'text' ? (
                    <textarea
                      rows={2}
                      value={formFields[col.key] || ''}
                      onChange={(e) =>
                        setFormFields((prev) => ({ ...prev, [col.key]: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-emerald-900/15 dark:border-emerald-400/20 bg-white dark:bg-emerald-950/85 text-xs"
                    />
                  ) : (
                    <input
                      type={col.fieldType}
                      value={formFields[col.key] || ''}
                      onChange={(e) =>
                        setFormFields((prev) => ({ ...prev, [col.key]: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-emerald-900/15 dark:border-emerald-400/20 bg-white dark:bg-emerald-950/85 text-xs font-mono-tabular"
                    />
                  )}
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowRowModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-900/5 dark:bg-emerald-900/40"
              >
                {t(lang, 'අවලංගු කරන්න', 'Cancel', 'ரத்து செய்')}
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-900 dark:bg-emerald-600 text-white hover:bg-emerald-800"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{t(lang, 'සුරකින්න', 'Save Entry', 'சேமி')}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Customize Columns Modal */}
      {showColsModal && (
        <div className="fixed inset-0 z-50 bg-emerald-950/55 backdrop-blur-sm flex items-center justify-center p-4 no-print">
          <div className="glass-surface max-w-xl w-full rounded-2xl p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-emerald-900/10 dark:border-emerald-400/15 pb-3">
              <h3 className="font-bold text-base text-emerald-950 dark:text-emerald-50">
                {t(lang, 'ආකෘති තීරු සංස්කරණය (Add / Rename / Remove Fields)', 'Customize Table Fields', 'நெடுவரிசைகளைத் தனிப்பயனாக்கு')}
              </h3>
              <button type="button" onClick={() => setShowColsModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              {draftCols.map((col, idx) => (
                <div key={`${col.key}_${idx}`} className="flex items-center gap-2">
                  <span className="text-[11px] font-mono-tabular w-6 text-emerald-900/60 dark:text-emerald-300/60">
                    {idx + 1}.
                  </span>
                  <input
                    type="text"
                    value={col.label}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraftCols((prev) =>
                        prev.map((c, i) => (i === idx ? { ...c, label: val } : c))
                      );
                    }}
                    className="flex-1 px-3 py-1.5 rounded-xl border border-emerald-900/15 dark:border-emerald-400/20 bg-white dark:bg-emerald-950/85 text-xs"
                  />
                  <select
                    value={col.fieldType}
                    onChange={(e) => {
                      const ft = e.target.value as 'text' | 'number' | 'date';
                      setDraftCols((prev) =>
                        prev.map((c, i) => (i === idx ? { ...c, fieldType: ft } : c))
                      );
                    }}
                    className="px-2 py-1.5 rounded-xl border border-emerald-900/15 dark:border-emerald-400/20 bg-white dark:bg-emerald-950/85 text-xs"
                  >
                    <option value="text">Text</option>
                    <option value="number">Number</option>
                    <option value="date">Date</option>
                  </select>
                  <button
                    type="button"
                    disabled={draftCols.length <= 1}
                    onClick={() => setDraftCols((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 disabled:opacity-35"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-emerald-900/10 dark:border-emerald-400/15">
              <input
                type="text"
                value={newColLabel}
                onChange={(e) => setNewColLabel(e.target.value)}
                placeholder={t(lang, 'නව තීරුවේ නම...', 'New field label...', 'புதிய புலப் பெயர்...')}
                className="flex-1 min-w-[160px] px-3 py-2 rounded-xl border border-emerald-900/15 dark:border-emerald-400/20 bg-white dark:bg-emerald-950/85 text-xs"
              />
              <select
                value={newColType}
                onChange={(e) => setNewColType(e.target.value as 'text' | 'number' | 'date')}
                className="px-2.5 py-2 rounded-xl border border-emerald-900/15 dark:border-emerald-400/20 bg-white dark:bg-emerald-950/85 text-xs"
              >
                <option value="text">Text</option>
                <option value="number">Number</option>
                <option value="date">Date</option>
              </select>
              <button
                type="button"
                onClick={handleAddDraftCol}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-sky-700 text-white text-xs font-semibold hover:bg-sky-800"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t(lang, 'එක් කරන්න', 'Add', 'சேர்')}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDraftCols(template.defaultColumns.map((c) => ({ ...c })))}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/50 border border-amber-300/60"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t(lang, 'මුල් ආකෘතියට යළි සකසන්න', 'Reset Default', 'இயல்புநிலை')}</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowColsModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-900/5 dark:bg-emerald-900/40"
                >
                  {t(lang, 'අවලංගු කරන්න', 'Cancel', 'ரத்து செய்')}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSaveDraftCols}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-900 dark:bg-emerald-600 text-white hover:bg-emerald-800"
                >
                  {t(lang, 'සුරකින්න', 'Save Columns', 'சேமி')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Excel / Word Upload Modal */}
      {showUploadModal && parsedDoc && (
        <div className="fixed inset-0 z-50 bg-emerald-950/55 backdrop-blur-sm flex items-center justify-center p-4 no-print">
          <div className="glass-surface max-w-3xl w-full rounded-2xl p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-emerald-900/10 dark:border-emerald-400/15 pb-3">
              <div>
                <h3 className="font-bold text-base text-emerald-950 dark:text-emerald-50">
                  {t(lang, 'Excel / Word දත්ත පරීක්ෂා කර ඇතුළත් කරන්න', 'Review & Import Uploaded Document', 'பதிவேற்றிய கோப்பை இறக்குமதி செய்க')}
                </h3>
                <p className="text-[11px] text-emerald-900/70 dark:text-emerald-200/75">
                  {uploadFileName} · {parsedDoc.sourceKind.toUpperCase()} · {parsedDoc.rows.length}{' '}
                  {t(lang, 'පේළි හමුවිය', 'rows detected', 'வரிகள்')}
                </p>
              </div>
              <button type="button" onClick={() => setShowUploadModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-semibold mb-1">
                  {t(lang, 'අදාළ අංශය (Division)', 'Target Division', 'பிரிவு')}
                </label>
                <select
                  value={uploadDivision}
                  onChange={(e) => setUploadDivision(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-emerald-900/15 dark:border-emerald-400/20 bg-white dark:bg-emerald-950/85"
                >
                  {DS_DIVISIONS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold mb-1">
                  {t(lang, 'ඇතුළත් කිරීමේ ක්‍රමය (Import Mode)', 'Import Mode', 'இறக்குமதி முறை')}
                </label>
                <select
                  value={uploadMode}
                  onChange={(e) => setUploadMode(e.target.value as 'append' | 'replace')}
                  className="w-full px-3 py-2 rounded-xl border border-emerald-900/15 dark:border-emerald-400/20 bg-white dark:bg-emerald-950/85 font-semibold"
                >
                  <option value="append">
                    {t(lang, 'පවතින දත්තවලට එක් කරන්න (Append)', 'Append to Existing Data', 'தற்போதுள்ளவற்றுடன் சேர்')}
                  </option>
                  <option value="replace">
                    {t(
                      lang,
                      `පැරණි දත්ත (${deletableInScope.length}) මකා අලුතින් දමන්න (Replace Fresh)`,
                      `Clear Old (${deletableInScope.length}) & Replace Fresh`,
                      `பழையதை (${deletableInScope.length}) நீக்கி புதிதாக சேர்`
                    )}
                  </option>
                </select>
              </div>
            </div>

            {parsedDoc.columns.length > 0 && (
              <label className="flex items-center gap-2 text-xs font-semibold text-emerald-950 dark:text-emerald-100 cursor-pointer">
                <input
                  type="checkbox"
                  checked={adoptUploadedCols}
                  onChange={(e) => setAdoptUploadedCols(e.target.checked)}
                />
                <span>
                  {t(
                    lang,
                    `ගොනුවේ ඇති තීරු (${parsedDoc.headers.length}) මෙම වගුවේ තීරු ලෙස භාවිතා කරන්න`,
                    `Adopt uploaded headers (${parsedDoc.headers.length}) as this table's columns`,
                    `பதிவேற்றிய நெடுவரிசைகளைப் (${parsedDoc.headers.length}) பயன்படுத்து`
                  )}
                </span>
              </label>
            )}

            {/* Preview First 5 Rows */}
            <div className="overflow-x-auto rounded-xl border border-emerald-900/12 dark:border-emerald-400/15 max-h-56">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead>
                  <tr className="bg-emerald-900/5 dark:bg-emerald-900/40 border-b border-emerald-900/10">
                    {parsedDoc.headers.slice(0, 8).map((h, i) => (
                      <th key={i} className="py-2 px-2.5 font-bold whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-900/8">
                  {parsedDoc.rows.slice(0, 5).map((r, rIdx) => (
                    <tr key={rIdx}>
                      {parsedDoc.headers.slice(0, 8).map((h, cIdx) => (
                        <td key={cIdx} className="py-1.5 px-2.5 max-w-[180px] truncate">
                          {r[h] || ''}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-900/5 dark:bg-emerald-900/40"
              >
                {t(lang, 'අවලංගු කරන්න', 'Cancel', 'ரத்து செய்')}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmUpload}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-900 dark:bg-emerald-600 text-white hover:bg-emerald-800"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>
                  {busy
                    ? t(lang, 'ඇතුළත් කරමින්...', 'Importing...', 'இறக்குமதி செய்கிறது...')
                    : t(lang, `පේළි ${parsedDoc.rows.length} ඇතුළත් කරන්න`, `Import ${parsedDoc.rows.length} Rows`, `${parsedDoc.rows.length} வரிகளைச் சேர்`)}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* A4 PDF Print Overlay */}
      {showPrintView && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm overflow-y-auto p-4 sm:p-8 print:static print:inset-auto print:bg-white print:p-0 print:overflow-visible">
          <div className="max-w-[210mm] mx-auto mb-4 flex items-center justify-between gap-3 bg-white rounded-xl p-3 shadow-lg no-print">
            <span className="text-xs font-bold text-emerald-950">
              {t(lang, 'A4 මුද්‍රණ පෙරදසුන — Save as PDF හෝ Print තෝරන්න', 'A4 Print Preview — Choose Save as PDF or Printer', 'A4 அச்சு முன்னோட்டம்')}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-900 text-white text-xs font-semibold hover:bg-emerald-800"
              >
                <Printer className="w-4 h-4" />
                <span>{t(lang, 'Print / Save PDF', 'Print / Save PDF', 'அச்சிடு / PDF')}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowPrintView(false)}
                className="px-3 py-2 rounded-xl bg-slate-100 text-slate-800 text-xs font-semibold hover:bg-slate-200"
              >
                {t(lang, 'වසන්න', 'Close', 'மூடு')}
              </button>
            </div>
          </div>

          <div className="max-w-[210mm] mx-auto bg-white text-slate-900 p-8 shadow-xl rounded-xl print:shadow-none print:rounded-none print:p-2 space-y-5">
            <div className="flex items-center gap-4 border-b-2 border-emerald-900 pb-4">
              <SriLankaEmblem className="w-14 h-14 shrink-0" />
              <div className="flex-1">
                <p className="text-[11px] font-bold tracking-wider uppercase text-emerald-900">
                  MATARA DS e-GOV MANAGER · ශ්‍රී ලංකා ප්‍රජාතාන්ත්‍රික සමාජවාදී ජනරජය
                </p>
                <h1 className="text-lg font-extrabold text-emerald-950">
                  මාතර කඩවත්සතර ප්‍රාදේශීය ලේකම් කාර්යාලය
                </h1>
                <p className="text-sm font-bold text-slate-800">
                  {lang === 'si' ? template.labelSi : template.labelEn}
                </p>
                <p className="text-[11px] text-slate-600">
                  {t(lang, 'වර්ෂය', 'Year', 'ஆண்டு')}: {selectedYear} ·{' '}
                  {t(lang, 'අංශය', 'Division', 'பிரிவு')}: {selectedDivision} ·{' '}
                  {t(lang, 'මුළු වාර්තා', 'Total Rows', 'மொத்த பதிவுகள்')}: {filteredRecords.length}
                </p>
              </div>
            </div>

            <table className="w-full border-collapse text-[10px]">
              <thead>
                <tr className="bg-emerald-900 text-white">
                  <th className="border border-emerald-950 px-2 py-1.5 text-left">#</th>
                  <th className="border border-emerald-950 px-2 py-1.5 text-left">
                    {t(lang, 'වර්ෂය / අංශය', 'Year / Division', 'ஆண்டு / பிரிவு')}
                  </th>
                  {activeColumns.map((c) => (
                    <th key={c.key} className="border border-emerald-950 px-2 py-1.5 text-left">
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredRecords.map((rec, i) => (
                  <tr key={rec.id} className={i % 2 === 1 ? 'bg-slate-50' : ''}>
                    <td className="border border-slate-300 px-2 py-1.5 align-top">{i + 1}</td>
                    <td className="border border-slate-300 px-2 py-1.5 align-top">
                      <strong>{rec.planYear}</strong>
                      <br />
                      {rec.divisionName}
                    </td>
                    {activeColumns.map((c) => (
                      <td key={c.key} className="border border-slate-300 px-2 py-1.5 align-top whitespace-pre-wrap">
                        {rec.fields?.[c.key] ?? rec.fields?.[c.label] ?? ''}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="pt-4 border-t border-slate-300 flex items-center justify-between text-[10px] text-slate-600">
              <span>MATARA DS e-GOV MANAGER — Digital Governance & Institutional Management System</span>
              <span>Printed: {new Date().toISOString().slice(0, 10)}</span>
            </div>
          </div>
        </div>
      )}

      {/* Delete Single Row Confirm */}
      <ConfirmDialog
        open={Boolean(confirmDeleteRow)}
        lang={lang}
        title={t(lang, 'මෙම පේළිය මකන්නද?', 'Delete this entry?', 'இந்த பதிவை நீக்கவா?')}
        description={confirmDeleteRow?.titleOrItem || ''}
        confirmLabel={t(lang, 'මකන්න', 'Delete', 'நீக்கு')}
        cancelLabel={t(lang, 'අවලංගු කරන්න', 'Cancel', 'ரத்து செய்')}
        variant="danger"
        loading={busy}
        onCancel={() => setConfirmDeleteRow(null)}
        onConfirm={async () => {
          if (!confirmDeleteRow) return;
          setBusy(true);
          try {
            await onDelete(confirmDeleteRow);
            setConfirmDeleteRow(null);
            setToast({
              type: 'ok',
              text: t(lang, 'දත්ත පේළිය මකා දමන ලදී.', 'Record deleted.', 'பதிவு நீக்கப்பட்டது.'),
            });
          } finally {
            setBusy(false);
          }
        }}
      />

      {/* Clear Old Scope Confirm */}
      <ConfirmDialog
        open={confirmClearScope}
        lang={lang}
        title={t(lang, 'පැරණි දත්ත මකා දමන්නද?', 'Clear Filtered Old Data?', 'பழைய தரவை அழிக்கவா?')}
        description={t(
          lang,
          `ඔබට මැකීමට අවසර ඇති පේළි ${deletableInScope.length} ක් (${selectedYear}) ස්ථිරවම ඉවත් වේ. ඉන්පසු අලුතින් දත්ත හෝ Excel ගොනු එක් කළ හැක.`,
          `${deletableInScope.length} permitted rows in the current filter (${selectedYear}) will be permanently removed so you can enter fresh data.`,
          `தற்போதைய வடிகட்டலில் உள்ள ${deletableInScope.length} பதிவுகள் நீக்கப்படும்.`
        )}
        confirmLabel={t(lang, 'මකා දමන්න', 'Clear Rows', 'அழி')}
        cancelLabel={t(lang, 'අවලංගු කරන්න', 'Cancel', 'ரத்து செய்')}
        variant="danger"
        loading={busy}
        onCancel={() => setConfirmClearScope(false)}
        onConfirm={async () => {
          setBusy(true);
          try {
            const count = await onBatchDelete(deletableInScope.map((r) => r.id));
            setConfirmClearScope(false);
            setToast({
              type: 'ok',
              text: t(
                lang,
                `පේළි ${count} ක් ඉවත් කරන ලදී. දැන් අලුත් දත්ත ඇතුළත් කළ හැක.`,
                `Cleared ${count} rows. You may now enter or upload fresh data.`,
                `${count} பதிவுகள் நீக்கப்பட்டன.`
              ),
            });
          } finally {
            setBusy(false);
          }
        }}
      />
    </>
  );
};
