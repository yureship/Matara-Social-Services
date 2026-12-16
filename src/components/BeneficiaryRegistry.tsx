import React, { useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Download,
  Edit3,
  Eye,
  Plus,
  Printer,
  QrCode,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppLanguage,
  Beneficiary,
  BeneficiaryGroup,
  GenderOption,
  WelfareActivity,
} from '../types';
import { BeneficiaryInput } from '../services/firestoreService';
import {
  calculateAgeFromDob,
  DISABILITY_CATEGORIES,
  downloadCsvFile,
  generateQrCodeId,
  MATARA_GN_DIVISIONS,
  parseSriLankanNic,
} from '../utils/sriLankaUtils';
import { ConfirmDialog } from './ConfirmDialog';
import { SriLankaEmblem } from './SriLankaEmblem';

interface BeneficiaryRegistryProps {
  beneficiaries: Beneficiary[];
  welfareActivities: WelfareActivity[];
  lang: AppLanguage;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canExport: boolean;
  onCreateBeneficiary: (input: BeneficiaryInput) => Promise<void>;
  onUpdateBeneficiary: (id: string, input: BeneficiaryInput) => Promise<void>;
  onDeleteBeneficiary: (beneficiary: Beneficiary) => Promise<void>;
  onOpenWelfareForBeneficiary: (beneficiary: Beneficiary) => void;
}

const emptyForm = (nextSerial: string): BeneficiaryInput => ({
  serialNo: nextSerial,
  fileNo: `MTR/SS/${new Date().getFullYear()}/${nextSerial.padStart(3, '0')}`,
  name: '',
  guardianName: '',
  address: '',
  gnDivision: MATARA_GN_DIVISIONS[0],
  disabilityStatus: DISABILITY_CATEGORIES[0].si,
  beneficiaryGroup: 'disabled',
  phone: '',
  nic: '',
  dob: '',
  gender: 'Male',
  qrCode: generateQrCodeId(nextSerial),
  rehabPlan: '',
});

export const BeneficiaryRegistry: React.FC<BeneficiaryRegistryProps> = ({
  beneficiaries,
  welfareActivities,
  lang,
  canCreate,
  canEdit,
  canDelete,
  canExport,
  onCreateBeneficiary,
  onUpdateBeneficiary,
  onDeleteBeneficiary,
  onOpenWelfareForBeneficiary,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<'all' | BeneficiaryGroup>('all');
  const [gnFilter, setGnFilter] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTarget, setEditingTarget] = useState<Beneficiary | null>(null);
  const [form, setForm] = useState<BeneficiaryInput>(() => emptyForm('1'));
  const [saving, setSaving] = useState(false);
  const [formNotice, setFormNotice] = useState<string | null>(null);

  const [detailBeneficiary, setDetailBeneficiary] = useState<Beneficiary | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<Beneficiary | null>(null);
  const [qrLookupOpen, setQrLookupOpen] = useState(false);
  const [qrSearchText, setQrSearchText] = useState('');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return beneficiaries.filter((b) => {
      if (groupFilter !== 'all' && b.beneficiaryGroup !== groupFilter) return false;
      if (gnFilter !== 'all' && b.gnDivision !== gnFilter) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.nic.toLowerCase().includes(q) ||
        b.fileNo.toLowerCase().includes(q) ||
        b.serialNo.toLowerCase().includes(q) ||
        b.qrCode.toLowerCase().includes(q) ||
        b.phone.toLowerCase().includes(q) ||
        b.address.toLowerCase().includes(q) ||
        b.guardianName.toLowerCase().includes(q)
      );
    });
  }, [beneficiaries, searchQuery, groupFilter, gnFilter]);

  const duplicateNicMatch = useMemo(() => {
    const clean = form.nic.trim().toUpperCase();
    if (!clean) return null;
    return beneficiaries.find(
      (b) => b.nic.trim().toUpperCase() === clean && b.id !== editingTarget?.id
    );
  }, [beneficiaries, form.nic, editingTarget]);

  const nicParsed = useMemo(() => parseSriLankanNic(form.nic), [form.nic]);

  const openCreateModal = () => {
    const nextSerial = String(beneficiaries.length + 1);
    setEditingTarget(null);
    setForm(emptyForm(nextSerial));
    setFormNotice(null);
    setModalOpen(true);
  };

  const openEditModal = (b: Beneficiary) => {
    setEditingTarget(b);
    setForm({
      serialNo: b.serialNo,
      fileNo: b.fileNo,
      name: b.name,
      guardianName: b.guardianName,
      address: b.address,
      gnDivision: b.gnDivision || MATARA_GN_DIVISIONS[0],
      disabilityStatus: b.disabilityStatus,
      beneficiaryGroup: b.beneficiaryGroup,
      phone: b.phone,
      nic: b.nic,
      dob: b.dob,
      gender: b.gender,
      qrCode: b.qrCode,
      rehabPlan: b.rehabPlan,
    });
    setFormNotice(null);
    setModalOpen(true);
  };

  const handleNicChange = (val: string) => {
    const parsed = parseSriLankanNic(val);
    setForm((prev) => ({
      ...prev,
      nic: val,
      dob: parsed.valid && !prev.dob ? parsed.dob : parsed.valid ? parsed.dob : prev.dob,
      gender: parsed.valid ? parsed.gender : prev.gender,
      beneficiaryGroup:
        parsed.valid && parsed.age !== null && parsed.age >= 70 && prev.beneficiaryGroup === 'disabled'
          ? 'both'
          : prev.beneficiaryGroup,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.address.trim()) {
      setFormNotice(
        lang === 'si'
          ? 'කරුණාකර නම සහ ලිපිනය අනිවාර්යයෙන් ඇතුළත් කරන්න.'
          : 'Please enter both Full Name and Address.'
      );
      return;
    }
    setSaving(true);
    setFormNotice(null);
    try {
      if (editingTarget) {
        await onUpdateBeneficiary(editingTarget.id, form);
      } else {
        await onCreateBeneficiary(form);
      }
      setModalOpen(false);
    } catch (err) {
      setFormNotice(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'අනු අංකය',
      'ලේඛන අංකය',
      'නම',
      'භාරකරුගේ නම',
      'ලිපිනය',
      'ග්‍රාම නිලධාරී වසම',
      'ආබාධිත භාවය',
      'දුරකථන අංකය',
      'ජා.හැ.අංකය',
      'උපන් දිනය',
      'ස්ත්‍රී පුරුෂ භාවය',
      'QR අංකය',
      'පුණරුත්තාපන සැලසුම්',
    ];
    const rows = filtered.map((b) => [
      b.serialNo,
      b.fileNo,
      b.name,
      b.guardianName,
      b.address,
      b.gnDivision,
      b.disabilityStatus,
      b.phone,
      b.nic,
      b.dob,
      b.gender === 'Female' ? 'ස්ත්‍රී' : 'පුරුෂ',
      b.qrCode,
      b.rehabPlan,
    ]);
    downloadCsvFile(`Matara_DS_Social_Services_${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
  };

  const qrMatchedBeneficiary = useMemo(() => {
    const q = qrSearchText.trim().toLowerCase();
    if (!q) return null;
    return (
      beneficiaries.find(
        (b) =>
          b.qrCode.toLowerCase() === q ||
          b.nic.toLowerCase() === q ||
          b.fileNo.toLowerCase() === q
      ) || null
    );
  }, [beneficiaries, qrSearchText]);

  const detailWelfare = useMemo(() => {
    if (!detailBeneficiary) return [];
    return welfareActivities.filter((w) => w.beneficiaryId === detailBeneficiary.id);
  }, [detailBeneficiary, welfareActivities]);

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="glass-surface rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="w-4 h-4 text-emerald-800/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                lang === 'si'
                  ? 'නම, ජා.හැ.අංකය, ලේඛන අංකය, QR හෝ ලිපිනය සොයන්න...'
                  : 'Search name, NIC, file no, QR code, or address...'
              }
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/85 border border-emerald-900/15 text-sm text-emerald-950 placeholder:text-emerald-900/45 focus:outline-none focus:ring-2 focus:ring-emerald-700/30"
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-emerald-950/6">
            {(
              [
                { id: 'all', si: 'සියල්ල', en: 'All' },
                { id: 'disabled', si: 'ආබාධිත', en: 'Disabled' },
                { id: 'elderly', si: 'වැඩිහිටි', en: 'Elderly' },
                { id: 'both', si: 'දෙවර්ගයම', en: 'Both' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setGroupFilter(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  groupFilter === item.id
                    ? 'bg-emerald-900 text-white shadow-sm'
                    : 'text-emerald-900/75 hover:text-emerald-950'
                }`}
              >
                {lang === 'si' ? item.si : item.en}
              </button>
            ))}
          </div>

          <select
            value={gnFilter}
            onChange={(e) => setGnFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white/85 border border-emerald-900/15 text-xs font-medium text-emerald-950 focus:outline-none"
            aria-label="Filter by GN Division"
          >
            <option value="all">{lang === 'si' ? 'සියලුම වසම් (All GN)' : 'All GN Divisions'}</option>
            {MATARA_GN_DIVISIONS.map((gn) => (
              <option key={gn} value={gn}>
                {gn}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setQrSearchText('');
              setQrLookupOpen(true);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/85 border border-emerald-900/15 text-xs font-semibold text-emerald-900 hover:bg-white transition-colors whitespace-nowrap"
          >
            <QrCode className="w-4 h-4 text-emerald-700" />
            <span>{lang === 'si' ? 'QR සෙවුම' : 'QR Lookup'}</span>
          </button>

          {canExport && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/85 border border-emerald-900/15 text-xs font-semibold text-emerald-900 hover:bg-white transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-emerald-700" />
              <span>CSV</span>
            </button>
          )}

          {canCreate && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-900 text-white text-xs font-semibold hover:bg-emerald-800 transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === 'si' ? 'නව පුද්ගලයෙකු එක් කරන්න' : 'Register Beneficiary'}</span>
            </button>
          )}
        </div>
      </div>

      {/* High-Density 12-Column Table */}
      <div className="glass-surface rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-emerald-900/10 flex items-center justify-between text-xs text-emerald-900/75">
          <span>
            {lang === 'si' ? 'ප්‍රතිලාභී ලේඛනය' : 'Beneficiary Registry'} ·{' '}
            <span className="font-mono-tabular font-semibold text-emerald-950">{filtered.length}</span>{' '}
            {lang === 'si' ? 'වාර්තා' : 'records'}
          </span>
          <span className="hidden sm:inline">
            {lang === 'si'
              ? 'Google Sheet තීරු 12ට අනුකූලයි'
              : 'Synced to 12-column Sheet schema'}
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm font-medium text-emerald-950">
              {lang === 'si'
                ? 'ගැලපෙන ප්‍රතිලාභී වාර්තා හමු නොවීය.'
                : 'No matching beneficiary records found.'}
            </p>
            <p className="text-xs text-emerald-900/65">
              {lang === 'si'
                ? 'නව පුද්ගලයෙකු ඇතුළත් කරන්න හෝ ඔබගේ Google Sheet එකෙන් දත්ත ආයාත කරන්න.'
                : 'Register a new beneficiary or import records from your connected Google Sheet.'}
            </p>
            {canCreate && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-900 text-white text-xs font-semibold hover:bg-emerald-800 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === 'si' ? 'පළමු වාර්තාව ඇතුළත් කරන්න' : 'Log First Beneficiary'}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-emerald-950/[0.04] text-emerald-950 border-b border-emerald-900/10">
                  <th className="py-3 px-3 font-semibold whitespace-nowrap">අනු අංකය</th>
                  <th className="py-3 px-3 font-semibold whitespace-nowrap">ලේඛන අංකය</th>
                  <th className="py-3 px-3 font-semibold whitespace-nowrap">නම</th>
                  <th className="py-3 px-3 font-semibold whitespace-nowrap">භාරකරුගේ නම</th>
                  <th className="py-3 px-3 font-semibold whitespace-nowrap">ලිපිනය</th>
                  <th className="py-3 px-3 font-semibold whitespace-nowrap">ආබාධිත භාවය</th>
                  <th className="py-3 px-3 font-semibold whitespace-nowrap">දුරකථන</th>
                  <th className="py-3 px-3 font-semibold whitespace-nowrap">ජා.හැ.අංකය</th>
                  <th className="py-3 px-3 font-semibold whitespace-nowrap">උපන් දිනය</th>
                  <th className="py-3 px-3 font-semibold whitespace-nowrap">ස්ත්‍රී/පුරුෂ</th>
                  <th className="py-3 px-3 font-semibold whitespace-nowrap">QR අංකය</th>
                  <th className="py-3 px-3 font-semibold whitespace-nowrap text-right">ක්‍රියාමාර්ග</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-900/8">
                {filtered.map((b) => (
                  <tr
                    key={b.id}
                    className="hover:bg-emerald-50/70 transition-colors"
                  >
                    <td className="py-2.5 px-3 font-mono-tabular font-semibold text-emerald-950 whitespace-nowrap">
                      {b.serialNo}
                    </td>
                    <td className="py-2.5 px-3 font-mono-tabular text-emerald-900 whitespace-nowrap">
                      {b.fileNo}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-emerald-950 max-w-[180px] truncate">
                      {b.name}
                    </td>
                    <td className="py-2.5 px-3 text-emerald-900/80 max-w-[150px] truncate">
                      {b.guardianName || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-emerald-900/80 max-w-[200px] truncate">
                      {b.address}
                    </td>
                    <td className="py-2.5 px-3 text-emerald-900 max-w-[160px] truncate">
                      {b.disabilityStatus}
                    </td>
                    <td className="py-2.5 px-3 font-mono-tabular text-emerald-900 whitespace-nowrap">
                      {b.phone || '—'}
                    </td>
                    <td className="py-2.5 px-3 font-mono-tabular text-emerald-950 whitespace-nowrap">
                      {b.nic || '—'}
                    </td>
                    <td className="py-2.5 px-3 font-mono-tabular text-emerald-900/80 whitespace-nowrap">
                      {b.dob || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-emerald-900 whitespace-nowrap">
                      {b.gender === 'Female' ? 'ස්ත්‍රී' : b.gender === 'Male' ? 'පුරුෂ' : 'Other'}
                    </td>
                    <td className="py-2.5 px-3 font-mono-tabular text-emerald-800 whitespace-nowrap">
                      {b.qrCode}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailBeneficiary(b)}
                          className="p-1.5 rounded-lg text-emerald-800 hover:bg-emerald-900/10 transition-colors"
                          title={lang === 'si' ? 'විස්තර සහ QR කාඩ්පත' : 'View Profile & QR Card'}
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => openEditModal(b)}
                            className="p-1.5 rounded-lg text-emerald-800 hover:bg-emerald-900/10 transition-colors"
                            title={lang === 'si' ? 'සංස්කරණය' : 'Edit'}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setDeleteCandidate(b)}
                            className="p-1.5 rounded-lg text-rose-700 hover:bg-rose-100 transition-colors"
                            title={lang === 'si' ? 'මකන්න' : 'Delete'}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Beneficiary Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-emerald-950/45 backdrop-blur-sm overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-surface max-w-3xl w-full rounded-3xl p-6 md:p-8 my-8 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-emerald-900/10 pb-4">
              <div>
                <h3 className="text-lg font-bold text-emerald-950">
                  {editingTarget
                    ? lang === 'si'
                      ? 'ප්‍රතිලාභී තොරතුරු යාවත්කාලීන කිරීම'
                      : 'Update Beneficiary Record'
                    : lang === 'si'
                    ? 'නව ආබාධිත / වැඩිහිටි පුද්ගලයෙකු ලියාපදිංචි කිරීම'
                    : 'Register Disabled / Elderly Beneficiary'}
                </h3>
                <p className="text-xs text-emerald-900/65 mt-0.5">
                  {lang === 'si'
                    ? 'ජා.හැ.අංකය ඇතුළත් කළ විට උපන් දිනය සහ ස්ත්‍රී/පුරුෂ භාවය ස්වයංක්‍රීයව පිරවේ.'
                    : 'Sri Lankan NIC automatically calculates date of birth, age, and gender.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-xl text-emerald-900/60 hover:bg-emerald-900/5"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formNotice && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-800">
                {formNotice}
              </div>
            )}

            {duplicateNicMatch && (
              <div className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-2.5 text-xs text-amber-900">
                {lang === 'si'
                  ? `අවවාදයයි: මෙම ජා.හැ.අංකය දැනටමත් "${duplicateNicMatch.name}" (${duplicateNicMatch.fileNo}) නමින් ලියාපදිංචි වී ඇත.`
                  : `Duplicate Warning: NIC already registered under "${duplicateNicMatch.name}" (${duplicateNicMatch.fileNo}).`}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-emerald-950 mb-1">
                    අනු අංකය (Serial No) *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.serialNo}
                    onChange={(e) => setForm({ ...form, serialNo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-white/90 border border-emerald-900/15 text-sm font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-emerald-950 mb-1">
                    ලේඛන අංකය (File No) *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.fileNo}
                    onChange={(e) => setForm({ ...form, fileNo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-white/90 border border-emerald-900/15 text-sm font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-emerald-950 mb-1">
                    QR අංකය (QR Code ID) *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.qrCode}
                    onChange={(e) => setForm({ ...form, qrCode: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-white/90 border border-emerald-900/15 text-sm font-mono-tabular"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-emerald-950 mb-1">
                    නම (Full Name) *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-white/90 border border-emerald-900/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-emerald-950 mb-1">
                    භාරකරුගේ නම (Guardian&apos;s Name)
                  </label>
                  <input
                    type="text"
                    value={form.guardianName}
                    onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-white/90 border border-emerald-900/15 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-emerald-950 mb-1">
                    ජා.හැ.අංකය (NIC Number)
                  </label>
                  <input
                    type="text"
                    value={form.nic}
                    onChange={(e) => handleNicChange(e.target.value)}
                    placeholder="198512345678 / 851234567V"
                    className="w-full px-3 py-2 rounded-xl bg-white/90 border border-emerald-900/15 text-sm font-mono-tabular"
                  />
                  {nicParsed.valid && nicParsed.age !== null && (
                    <p className="text-[11px] text-emerald-800 mt-1 font-mono-tabular">
                      {lang === 'si'
                        ? `වයස අවු. ${nicParsed.age} · ස්වයංක්‍රීයව හඳුනාගන්නා ලදී`
                        : `Age ${nicParsed.age} yrs · Auto-detected`}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-emerald-950 mb-1">
                    උපන් දිනය (Date of Birth)
                  </label>
                  <input
                    type="date"
                    value={form.dob}
                    onChange={(e) => setForm({ ...form, dob: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-white/90 border border-emerald-900/15 text-sm font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-emerald-950 mb-1">
                    ස්ත්‍රී පුරුෂ භාවය (Gender)
                  </label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value as GenderOption })}
                    className="w-full px-3 py-2 rounded-xl bg-white/90 border border-emerald-900/15 text-sm"
                  >
                    <option value="Male">පුරුෂ (Male)</option>
                    <option value="Female">ස්ත්‍රී (Female)</option>
                    <option value="Other">වෙනත් (Other)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-emerald-950 mb-1">
                    ලිපිනය (Address) *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-white/90 border border-emerald-900/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-emerald-950 mb-1">
                    ග්‍රාම නිලධාරී වසම (GN Division)
                  </label>
                  <select
                    value={form.gnDivision}
                    onChange={(e) => setForm({ ...form, gnDivision: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-white/90 border border-emerald-900/15 text-sm"
                  >
                    {MATARA_GN_DIVISIONS.map((gn) => (
                      <option key={gn} value={gn}>
                        {gn}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-emerald-950 mb-1">
                    ප්‍රතිලාභී කාණ්ඩය (Group)
                  </label>
                  <select
                    value={form.beneficiaryGroup}
                    onChange={(e) =>
                      setForm({ ...form, beneficiaryGroup: e.target.value as BeneficiaryGroup })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white/90 border border-emerald-900/15 text-sm"
                  >
                    <option value="disabled">ආබාධිත (Disabled)</option>
                    <option value="elderly">වැඩිහිටි (Elderly 70+)</option>
                    <option value="both">ආබාධිත හා වැඩිහිටි (Both)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-emerald-950 mb-1">
                    ආබාධිත භාවය (Disability Status)
                  </label>
                  <input
                    type="text"
                    list="disability-options"
                    value={form.disabilityStatus}
                    onChange={(e) => setForm({ ...form, disabilityStatus: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-white/90 border border-emerald-900/15 text-sm"
                  />
                  <datalist id="disability-options">
                    {DISABILITY_CATEGORIES.map((d) => (
                      <option key={d.si} value={d.si} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-emerald-950 mb-1">
                    දුරකථන අංකය (Phone)
                  </label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="07X-XXXXXXX"
                    className="w-full px-3 py-2 rounded-xl bg-white/90 border border-emerald-900/15 text-sm font-mono-tabular"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-emerald-950 mb-1">
                  පුණරුත්තාපන සැලසුම් (Rehabilitation Plan)
                </label>
                <textarea
                  rows={2}
                  value={form.rehabPlan}
                  onChange={(e) => setForm({ ...form, rehabPlan: e.target.value })}
                  placeholder={
                    lang === 'si'
                      ? 'අවශ්‍ය උපකරණ, දීමනා හෝ පුණරුත්තාපන සැලසුම සඳහන් කරන්න...'
                      : 'Specify rehabilitation needs, assistive device plans, or follow-up notes...'
                  }
                  className="w-full px-3 py-2 rounded-xl bg-white/90 border border-emerald-900/15 text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-emerald-900/10">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-emerald-900 bg-emerald-900/5 hover:bg-emerald-900/10"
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
                    : editingTarget
                    ? lang === 'si'
                      ? 'යාවත්කාලීන කරන්න'
                      : 'Update Record'
                    : lang === 'si'
                    ? 'ලියාපදිංචි කරන්න'
                    : 'Save Beneficiary'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail + Printable Official QR ID Card Modal */}
      {detailBeneficiary && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-emerald-950/50 backdrop-blur-sm overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-surface max-w-3xl w-full rounded-3xl p-6 md:p-8 my-8 space-y-6 shadow-2xl">
            <div className="flex items-center justify-between no-print">
              <h3 className="text-lg font-bold text-emerald-950">
                {lang === 'si' ? 'ප්‍රතිලාභී ගොනුව සහ QR හැඳුනුම්පත' : 'Beneficiary Profile & QR ID Card'}
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-900 text-white text-xs font-semibold hover:bg-emerald-800"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{lang === 'si' ? 'QR කාඩ්පත මුද්‍රණය' : 'Print QR Card'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailBeneficiary(null)}
                  className="p-2 rounded-xl text-emerald-900/60 hover:bg-emerald-900/5"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Official Printable QR Card */}
            <div className="rounded-2xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-900 text-white p-6 flex flex-col sm:flex-row items-center justify-between gap-6 border border-emerald-300/25">
              <div className="space-y-3 flex-1">
                <div className="flex items-center gap-3">
                  <SriLankaEmblem className="w-11 h-11 shrink-0" />
                  <div>
                    <p className="text-[11px] text-emerald-200 font-medium">
                      මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය · සමාජ සේවා අංශය
                    </p>
                    <p className="text-xs text-emerald-100/80">
                      Matara Divisional Secretariat · Social Services Division
                    </p>
                  </div>
                </div>
                <div className="pt-1 space-y-1">
                  <p className="text-xl font-bold">{detailBeneficiary.name}</p>
                  <p className="text-xs text-emerald-100">
                    NIC: <span className="font-mono-tabular font-semibold">{detailBeneficiary.nic || 'N/A'}</span> ·
                    File: <span className="font-mono-tabular font-semibold">{detailBeneficiary.fileNo}</span>
                  </p>
                  <p className="text-xs text-emerald-200">{detailBeneficiary.disabilityStatus}</p>
                  <p className="text-xs text-emerald-100/80">
                    {detailBeneficiary.address} · {detailBeneficiary.phone}
                  </p>
                </div>
              </div>

              <div className="bg-white p-3 rounded-2xl text-center space-y-1.5 shrink-0">
                <QRCodeSVG
                  value={JSON.stringify({
                    qr: detailBeneficiary.qrCode,
                    file: detailBeneficiary.fileNo,
                    nic: detailBeneficiary.nic,
                    name: detailBeneficiary.name,
                  })}
                  size={120}
                  level="M"
                />
                <p className="text-[11px] font-mono-tabular font-bold text-emerald-950">
                  {detailBeneficiary.qrCode}
                </p>
              </div>
            </div>

            {/* Rehab & Linked Social Service Welfare History */}
            <div className="space-y-3 no-print">
              <div className="rounded-xl bg-emerald-50/80 border border-emerald-200/70 p-4">
                <p className="text-xs font-semibold text-emerald-950 mb-1">
                  {lang === 'si' ? 'පුණරුත්තාපන සැලසුම් (Rehabilitation Plan)' : 'Rehabilitation Plan'}
                </p>
                <p className="text-sm text-emerald-900/85">
                  {detailBeneficiary.rehabPlan || (lang === 'si' ? 'සටහන් කර නොමැත' : 'No plan recorded yet')}
                </p>
              </div>

              <div className="flex items-center justify-between pt-2">
                <h4 className="text-sm font-bold text-emerald-950">
                  {lang === 'si' ? 'ලබා දුන් සමාජ සේවා ආධාර' : 'Social Services Welfare History'}
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    const target = detailBeneficiary;
                    setDetailBeneficiary(null);
                    onOpenWelfareForBeneficiary(target);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-900 text-white text-xs font-semibold hover:bg-emerald-800"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{lang === 'si' ? 'ආධාර / උපකරණ එක් කරන්න' : 'Add Aid / Equipment'}</span>
                </button>
              </div>

              {detailWelfare.length === 0 ? (
                <p className="text-xs text-emerald-900/65 py-4 text-center">
                  {lang === 'si'
                    ? 'මෙම පුද්ගලයා සඳහා තවමත් දීමනා හෝ උපකරණ සටහන් කර නොමැත.'
                    : 'No allowances, equipment, or housing aid logged for this beneficiary yet.'}
                </p>
              ) : (
                <div className="divide-y divide-emerald-900/10 border border-emerald-900/10 rounded-xl bg-white/75">
                  {detailWelfare.map((w) => (
                    <div key={w.id} className="px-4 py-3 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-emerald-950">{w.serviceTitle}</p>
                        <p className="text-emerald-900/70">
                          {w.dateIssued} · {w.amountOrQty}
                        </p>
                      </div>
                      <span className="font-mono-tabular font-semibold text-emerald-900 capitalize">
                        {w.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Quick QR Lookup Modal */}
      {qrLookupOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-emerald-950/45 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-surface max-w-md w-full rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-emerald-950">
                {lang === 'si' ? 'QR අංකයෙන් ඉක්මන් සෙවුම' : 'Instant QR / NIC File Lookup'}
              </h3>
              <button
                type="button"
                onClick={() => setQrLookupOpen(false)}
                className="p-1.5 rounded-lg text-emerald-900/60 hover:bg-emerald-900/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={qrSearchText}
              onChange={(e) => setQrSearchText(e.target.value)}
              placeholder="MTR-SS-... / NIC / File No"
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-emerald-900/15 text-sm font-mono-tabular"
            />
            {qrMatchedBeneficiary ? (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 space-y-2">
                <p className="font-bold text-emerald-950">{qrMatchedBeneficiary.name}</p>
                <p className="text-xs text-emerald-900/80">
                  {qrMatchedBeneficiary.fileNo} · {qrMatchedBeneficiary.disabilityStatus}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQrLookupOpen(false);
                    setDetailBeneficiary(qrMatchedBeneficiary);
                  }}
                  className="w-full py-2 rounded-lg bg-emerald-900 text-white text-xs font-semibold hover:bg-emerald-800"
                >
                  {lang === 'si' ? 'ගොනුව විවෘත කරන්න' : 'Open Full Profile'}
                </button>
              </div>
            ) : (
              <p className="text-xs text-emerald-900/65">
                {qrSearchText.trim()
                  ? lang === 'si'
                    ? 'ගැලපෙන QR අංකයක් හමු නොවීය.'
                    : 'No beneficiary matched that QR, NIC, or File number.'
                  : lang === 'si'
                  ? 'QR කාඩ්පතේ අංකය ඇතුළත් කරන්න.'
                  : 'Enter a QR code ID, NIC, or File No to jump directly to the record.'}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteCandidate)}
        title={lang === 'si' ? 'ප්‍රතිලාභී වාර්තාව මකා දමන්නද?' : 'Delete Beneficiary Record?'}
        description={
          deleteCandidate
            ? `${deleteCandidate.name} (${deleteCandidate.fileNo}) හි වාර්තාව ස්ථිරවම මකා දැමීමට ඔබට විශ්වාසද?`
            : ''
        }
        confirmLabel={lang === 'si' ? 'මකා දමන්න' : 'Delete Record'}
        variant="danger"
        onCancel={() => setDeleteCandidate(null)}
        onConfirm={async () => {
          if (deleteCandidate) {
            await onDeleteBeneficiary(deleteCandidate);
            setDeleteCandidate(null);
          }
        }}
      />
    </div>
  );
};
