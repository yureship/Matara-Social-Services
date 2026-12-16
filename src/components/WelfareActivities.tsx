import React, { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  Download,
  HeartHandshake,
  Home,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppLanguage,
  Beneficiary,
  WelfareActivity,
  WelfareCategory,
  WelfareStatus,
} from '../types';
import { WelfareInput } from '../services/firestoreService';
import { downloadCsvFile, SOCIAL_SERVICE_CATALOG } from '../utils/sriLankaUtils';
import { ConfirmDialog } from './ConfirmDialog';

interface WelfareActivitiesProps {
  beneficiaries: Beneficiary[];
  welfareActivities: WelfareActivity[];
  lang: AppLanguage;
  canManageWelfare: boolean;
  isSystemOrSuperAdmin: boolean;
  canExport: boolean;
  initialCategory?: WelfareCategory | 'all';
  preselectedBeneficiary?: Beneficiary | null;
  onClearPreselected?: () => void;
  onCreateWelfare: (input: WelfareInput) => Promise<void>;
  onUpdateWelfareStatus: (id: string, status: WelfareStatus) => Promise<void>;
  onDeleteWelfare: (activity: WelfareActivity) => Promise<void>;
}

const STATUS_LABELS: Record<WelfareStatus, { si: string; en: string; colorClass: string }> = {
  requested: { si: 'ඉල්ලුම් කර ඇත', en: 'Requested', colorClass: 'text-amber-800' },
  approved: { si: 'අනුමතයි', en: 'Approved', colorClass: 'text-sky-800' },
  disbursed: { si: 'ලබා දී ඇත', en: 'Disbursed', colorClass: 'text-emerald-800' },
  completed: { si: 'සම්පූර්ණයි', en: 'Completed', colorClass: 'text-emerald-950 font-bold' },
  rejected: { si: 'ප්‍රතික්ෂේපයි', en: 'Rejected', colorClass: 'text-rose-700' },
};

export const WelfareActivities: React.FC<WelfareActivitiesProps> = ({
  beneficiaries,
  welfareActivities,
  lang,
  canManageWelfare,
  isSystemOrSuperAdmin,
  canExport,
  initialCategory = 'all',
  preselectedBeneficiary,
  onClearPreselected,
  onCreateWelfare,
  onUpdateWelfareStatus,
  onDeleteWelfare,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'all' | WelfareCategory>(initialCategory);
  const [statusFilter, setStatusFilter] = useState<'all' | WelfareStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WelfareActivity | null>(null);

  const [beneficiaryId, setBeneficiaryId] = useState('');
  const [serviceCategory, setServiceCategory] = useState<WelfareCategory>('allowance');
  const [serviceTitle, setServiceTitle] = useState(SOCIAL_SERVICE_CATALOG.allowance.items[0]);
  const [amountOrQty, setAmountOrQty] = useState('Rs. 7,500');
  const [numericAmount, setNumericAmount] = useState<number>(7500);
  const [status, setStatus] = useState<WelfareStatus>('approved');
  const [dateIssued, setDateIssued] = useState(() => new Date().toISOString().slice(0, 10));
  const [remarks, setRemarks] = useState('');

  useEffect(() => {
    if (initialCategory) setCategoryFilter(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    if (preselectedBeneficiary) {
      setBeneficiaryId(preselectedBeneficiary.id);
      setModalOpen(true);
      if (onClearPreselected) onClearPreselected();
    }
  }, [preselectedBeneficiary, onClearPreselected]);

  const handleCategoryPick = (cat: WelfareCategory) => {
    setServiceCategory(cat);
    const defaultItem = SOCIAL_SERVICE_CATALOG[cat].items[0];
    setServiceTitle(defaultItem);
    if (cat === 'allowance') {
      setAmountOrQty('Rs. 7,500');
      setNumericAmount(7500);
    } else if (cat === 'equipment') {
      setAmountOrQty('1 Unit');
      setNumericAmount(0);
    } else if (cat === 'housing_aid') {
      setAmountOrQty('Rs. 150,000');
      setNumericAmount(150000);
    } else {
      setAmountOrQty('1 Plan / ID');
      setNumericAmount(0);
    }
  };

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return welfareActivities.filter((w) => {
      if (categoryFilter !== 'all' && w.serviceCategory !== categoryFilter) return false;
      if (statusFilter !== 'all' && w.status !== statusFilter) return false;
      if (!q) return true;
      return (
        w.beneficiaryName.toLowerCase().includes(q) ||
        w.beneficiaryNic.toLowerCase().includes(q) ||
        w.serviceTitle.toLowerCase().includes(q) ||
        w.remarks.toLowerCase().includes(q)
      );
    });
  }, [welfareActivities, categoryFilter, statusFilter, searchQuery]);

  const categoryCounts = useMemo(() => {
    return {
      allowance: welfareActivities.filter((w) => w.serviceCategory === 'allowance').length,
      equipment: welfareActivities.filter((w) => w.serviceCategory === 'equipment').length,
      housing_aid: welfareActivities.filter((w) => w.serviceCategory === 'housing_aid').length,
      rehabilitation: welfareActivities.filter((w) => w.serviceCategory === 'rehabilitation').length,
    };
  }, [welfareActivities]);

  const openNewModal = () => {
    setBeneficiaryId(beneficiaries[0]?.id || '');
    handleCategoryPick('allowance');
    setStatus('approved');
    setDateIssued(new Date().toISOString().slice(0, 10));
    setRemarks('');
    setNotice(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetBen = beneficiaries.find((b) => b.id === beneficiaryId);
    if (!targetBen) {
      setNotice(
        lang === 'si'
          ? 'කරුණාකර ලියාපදිංචි ප්‍රතිලාභියෙකු තෝරන්න.'
          : 'Please select a registered beneficiary first.'
      );
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      await onCreateWelfare({
        beneficiaryId: targetBen.id,
        beneficiaryName: targetBen.name,
        beneficiaryNic: targetBen.nic,
        serviceCategory,
        serviceTitle,
        amountOrQty,
        numericAmount: Number(numericAmount) || 0,
        status,
        dateIssued,
        remarks,
      });
      setModalOpen(false);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Failed to save welfare record.');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    const headers = [
      'Beneficiary',
      'NIC',
      'Category',
      'Service / Aid',
      'Amount / Qty',
      'Value (Rs.)',
      'Status',
      'Date',
      'Handled By',
      'Remarks',
    ];
    const rows = filtered.map((w) => [
      w.beneficiaryName,
      w.beneficiaryNic,
      w.serviceCategory,
      w.serviceTitle,
      w.amountOrQty,
      w.numericAmount,
      w.status,
      w.dateIssued,
      w.handledByName,
      w.remarks,
    ]);
    downloadCsvFile(`Matara_DS_Social_Welfare_${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
  };

  return (
    <div className="space-y-6">
      {/* Pastel Category Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {(
          [
            {
              id: 'allowance',
              icon: Banknote,
              si: 'දීමනා ලබාදීම',
              en: 'Allowances',
              style: 'bg-amber-50/90 border-amber-200/80 text-amber-950',
              iconColor: 'text-amber-700',
            },
            {
              id: 'equipment',
              icon: Package,
              si: 'උපකරණ ලබාදීම',
              en: 'Assistive Equipment',
              style: 'bg-sky-50/90 border-sky-200/80 text-sky-950',
              iconColor: 'text-sky-700',
            },
            {
              id: 'housing_aid',
              icon: Home,
              si: 'නිවාස ආධාර',
              en: 'Housing Aid',
              style: 'bg-rose-50/85 border-rose-200/80 text-rose-950',
              iconColor: 'text-rose-700',
            },
            {
              id: 'rehabilitation',
              icon: HeartHandshake,
              si: 'පුණරුත්තාපන සැලසුම්',
              en: 'Rehabilitation & IDs',
              style: 'bg-emerald-50/90 border-emerald-200/80 text-emerald-950',
              iconColor: 'text-emerald-700',
            },
          ] as const
        ).map((card) => {
          const Icon = card.icon;
          const active = categoryFilter === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setCategoryFilter(active ? 'all' : card.id)}
              className={`text-left rounded-2xl p-4 border transition-all flex items-center justify-between ${
                card.style
              } ${active ? 'ring-2 ring-emerald-800' : 'hover:opacity-95'}`}
            >
              <div>
                <p className="text-xs font-semibold opacity-80">
                  {lang === 'si' ? card.si : card.en}
                </p>
                <p className="text-2xl font-bold font-mono-tabular mt-1">
                  {categoryCounts[card.id]}
                </p>
              </div>
              <Icon className={`w-6 h-6 ${card.iconColor}`} />
            </button>
          );
        })}
      </div>

      {/* Filter & Action Toolbar */}
      <div className="glass-surface rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-emerald-800/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                lang === 'si'
                  ? 'ප්‍රතිලාභී නම, NIC හෝ සේවාව සොයන්න...'
                  : 'Search beneficiary, NIC, or service...'
              }
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/85 border border-emerald-900/15 text-sm"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | WelfareStatus)}
            className="px-3 py-2.5 rounded-xl bg-white/85 border border-emerald-900/15 text-xs font-semibold text-emerald-950"
          >
            <option value="all">{lang === 'si' ? 'සියලුම තත්ත්වයන්' : 'All Statuses'}</option>
            <option value="requested">{lang === 'si' ? 'ඉල්ලුම් කර ඇත' : 'Requested'}</option>
            <option value="approved">{lang === 'si' ? 'අනුමතයි' : 'Approved'}</option>
            <option value="disbursed">{lang === 'si' ? 'ලබා දී ඇත' : 'Disbursed'}</option>
            <option value="completed">{lang === 'si' ? 'සම්පූර්ණයි' : 'Completed'}</option>
            <option value="rejected">{lang === 'si' ? 'ප්‍රතික්ෂේපයි' : 'Rejected'}</option>
          </select>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {canExport && (
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/85 border border-emerald-900/15 text-xs font-semibold text-emerald-900 hover:bg-white"
            >
              <Download className="w-4 h-4 text-emerald-700" />
              <span>CSV</span>
            </button>
          )}
          {canManageWelfare && (
            <button
              type="button"
              onClick={openNewModal}
              disabled={beneficiaries.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-900 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === 'si' ? 'නව සමාජ සේවා ආධාරයක්' : 'Record Welfare Service'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Welfare Table */}
      <div className="glass-surface rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm font-medium text-emerald-950">
              {lang === 'si'
                ? 'තෝරාගත් කාණ්ඩය යටතේ සමාජ සේවා වාර්තා නොමැත.'
                : 'No social service welfare records found for this filter.'}
            </p>
            <p className="text-xs text-emerald-900/65">
              {beneficiaries.length === 0
                ? lang === 'si'
                  ? 'ආධාර සටහන් කිරීමට පෙර ප්‍රතිලාභී ලේඛනයට පුද්ගලයෙකු එක් කරන්න.'
                  : 'Register at least one beneficiary first before logging allowances or equipment.'
                : lang === 'si'
                ? 'දීමනා, උපකරණ හෝ නිවාස ආධාර සටහන් කිරීමට ඉහත බොත්තම භාවිතා කරන්න.'
                : 'Use the button above to record allowances, assistive equipment, or housing aid.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-emerald-950/[0.04] text-emerald-950 border-b border-emerald-900/10">
                  <th className="py-3 px-4 font-semibold">දිනය</th>
                  <th className="py-3 px-4 font-semibold">ප්‍රතිලාභියා</th>
                  <th className="py-3 px-4 font-semibold">අංශය (Category)</th>
                  <th className="py-3 px-4 font-semibold">සේවාව / ආධාරය</th>
                  <th className="py-3 px-4 font-semibold">ප්‍රමාණය / මුදල</th>
                  <th className="py-3 px-4 font-semibold">තත්ත්වය</th>
                  <th className="py-3 px-4 font-semibold">නිලධාරියා</th>
                  <th className="py-3 px-4 font-semibold text-right">ක්‍රියාමාර්ග</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-900/8">
                {filtered.map((w) => {
                  const catInfo = SOCIAL_SERVICE_CATALOG[w.serviceCategory];
                  const stInfo = STATUS_LABELS[w.status];
                  const isTerminal = w.status === 'completed' || w.status === 'rejected';
                  const canAdvance = canManageWelfare && (!isTerminal || isSystemOrSuperAdmin);

                  return (
                    <tr key={w.id} className="hover:bg-emerald-50/70 transition-colors">
                      <td className="py-3 px-4 font-mono-tabular whitespace-nowrap">
                        {w.dateIssued}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-emerald-950">{w.beneficiaryName}</p>
                        <p className="text-[11px] font-mono-tabular text-emerald-900/65">
                          {w.beneficiaryNic || '—'}
                        </p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-emerald-900">
                        {lang === 'si' ? catInfo.labelSi : catInfo.labelEn}
                      </td>
                      <td className="py-3 px-4 font-medium text-emerald-950 max-w-[240px]">
                        <p className="truncate">{w.serviceTitle}</p>
                        {w.remarks && (
                          <p className="text-[11px] text-emerald-900/65 truncate">{w.remarks}</p>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular font-semibold text-emerald-950 whitespace-nowrap">
                        {w.amountOrQty}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {canAdvance ? (
                          <select
                            value={w.status}
                            onChange={(e) =>
                              onUpdateWelfareStatus(w.id, e.target.value as WelfareStatus)
                            }
                            className={`px-2 py-1 rounded-lg bg-white/85 border border-emerald-900/15 text-xs font-semibold ${stInfo.colorClass}`}
                          >
                            <option value="requested">Requested / ඉල්ලුම්</option>
                            <option value="approved">Approved / අනුමතයි</option>
                            <option value="disbursed">Disbursed / ලබා දී ඇත</option>
                            <option value="completed">Completed / සම්පූර්ණයි</option>
                            <option value="rejected">Rejected / ප්‍රතික්ෂේපයි</option>
                          </select>
                        ) : (
                          <span className={`inline-flex items-center gap-1 ${stInfo.colorClass}`}>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {lang === 'si' ? stInfo.si : stInfo.en}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-emerald-900/75 whitespace-nowrap">
                        {w.handledByName}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {isSystemOrSuperAdmin && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(w)}
                            className="p-1.5 rounded-lg text-rose-700 hover:bg-rose-100"
                            title="Delete record"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Welfare Activity Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-emerald-950/45 backdrop-blur-sm overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-surface max-w-xl w-full rounded-3xl p-6 md:p-8 my-8 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-emerald-900/10 pb-4">
              <h3 className="text-lg font-bold text-emerald-950">
                {lang === 'si'
                  ? 'සමාජ සේවා ආධාර / උපකරණ සටහන් කිරීම'
                  : 'Log Social Service Welfare Assistance'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-xl text-emerald-900/60 hover:bg-emerald-900/5"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {notice && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-800">
                {notice}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-emerald-950 mb-1">
                  ප්‍රතිලාභියා තෝරන්න (Beneficiary) *
                </label>
                <select
                  value={beneficiaryId}
                  onChange={(e) => setBeneficiaryId(e.target.value)}
                  required
                  className="w-full px-3 py-2.5 rounded-xl bg-white/90 border border-emerald-900/15 text-sm"
                >
                  {beneficiaries.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.serialNo} · {b.name} ({b.nic || b.fileNo})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-emerald-950 mb-1.5">
                  සමාජ සේවා කාණ්ඩය (Service Category)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(SOCIAL_SERVICE_CATALOG) as WelfareCategory[]).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => handleCategoryPick(cat)}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold border text-left transition-colors ${
                        serviceCategory === cat
                          ? 'bg-emerald-900 text-white border-emerald-900'
                          : 'bg-white/80 text-emerald-950 border-emerald-900/15 hover:bg-white'
                      }`}
                    >
                      {lang === 'si'
                        ? SOCIAL_SERVICE_CATALOG[cat].labelSi
                        : SOCIAL_SERVICE_CATALOG[cat].labelEn}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-emerald-950 mb-1">
                  සේවාව / උපකරණය / දීමනාව (Specific Aid Item) *
                </label>
                <select
                  value={serviceTitle}
                  onChange={(e) => setServiceTitle(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-white/90 border border-emerald-900/15 text-sm"
                >
                  {SOCIAL_SERVICE_CATALOG[serviceCategory].items.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-emerald-950 mb-1">
                    ප්‍රමාණය / විස්තරය
                  </label>
                  <input
                    type="text"
                    required
                    value={amountOrQty}
                    onChange={(e) => setAmountOrQty(e.target.value)}
                    placeholder="Rs. 7,500 / 1 Unit"
                    className="w-full px-3 py-2 rounded-xl bg-white/90 border border-emerald-900/15 text-sm font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-emerald-950 mb-1">
                    මූල්‍ය වටිනාකම (Rs.)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={numericAmount}
                    onChange={(e) => setNumericAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-white/90 border border-emerald-900/15 text-sm font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-emerald-950 mb-1">
                    දිනය (Date)
                  </label>
                  <input
                    type="date"
                    required
                    value={dateIssued}
                    onChange={(e) => setDateIssued(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white/90 border border-emerald-900/15 text-sm font-mono-tabular"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-emerald-950 mb-1">
                    තත්ත්වය (Status)
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as WelfareStatus)}
                    className="w-full px-3 py-2 rounded-xl bg-white/90 border border-emerald-900/15 text-sm"
                  >
                    <option value="requested">ඉල්ලුම් කර ඇත (Requested)</option>
                    <option value="approved">අනුමතයි (Approved)</option>
                    <option value="disbursed">ලබා දී ඇත (Disbursed)</option>
                    <option value="completed">සම්පූර්ණයි (Completed)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-emerald-950 mb-1">
                    සටහන් (Remarks)
                  </label>
                  <input
                    type="text"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Voucher no / Serial no..."
                    className="w-full px-3 py-2 rounded-xl bg-white/90 border border-emerald-900/15 text-sm"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-emerald-900/10">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-emerald-900 bg-emerald-900/5"
                >
                  {lang === 'si' ? 'අවලංගු කරන්න' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-900 hover:bg-emerald-800 disabled:opacity-60"
                >
                  {saving
                    ? lang === 'si'
                      ? 'සුරැකෙමින්...'
                      : 'Saving...'
                    : lang === 'si'
                    ? 'වාර්තාව සුරකින්න'
                    : 'Save Welfare Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={lang === 'si' ? 'ආධාර වාර්තාව මකා දමන්නද?' : 'Delete Welfare Record?'}
        description={
          deleteTarget
            ? `${deleteTarget.beneficiaryName} — ${deleteTarget.serviceTitle} (${deleteTarget.amountOrQty})`
            : ''
        }
        confirmLabel={lang === 'si' ? 'මකා දමන්න' : 'Delete'}
        variant="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await onDeleteWelfare(deleteTarget);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};
