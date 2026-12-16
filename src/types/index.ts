export type AppLanguage = 'si' | 'en';

export type StaffRole = 'officer' | 'system_admin';
export type EffectiveRole = StaffRole | 'super_admin';
export type StaffStatus = 'pending' | 'active' | 'suspended';

export interface OfficerPermissions {
  canCreateBeneficiary: boolean;
  canEditBeneficiary: boolean;
  canDeleteBeneficiary: boolean;
  canManageWelfare: boolean;
  canSyncSheets: boolean;
  canExportData: boolean;
}

export interface StaffMember extends OfficerPermissions {
  uid: string;
  email: string;
  displayName: string;
  designation: string;
  role: StaffRole;
  status: StaffStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SuperAdminRecord {
  uid: string;
  email: string;
  displayName: string;
  addedBy: string;
  createdAt?: unknown;
}

export type BeneficiaryGroup = 'disabled' | 'elderly' | 'both';
export type GenderOption = 'Male' | 'Female' | 'Other';

export interface Beneficiary {
  id: string;
  serialNo: string;          // අනු අංකය
  fileNo: string;            // ලේඛන අංකය
  name: string;              // නම
  guardianName: string;      // භාරකරුගේ නම
  address: string;           // ලිපිනය
  gnDivision: string;        // ග්‍රාම නිලධාරී වසම
  disabilityStatus: string;  // ආබාධිත භාවය
  beneficiaryGroup: BeneficiaryGroup;
  phone: string;             // දුරකථන අංකය
  nic: string;               // ජා.හැ.අංකය
  dob: string;               // උපන් දිනය
  gender: GenderOption;      // ස්ත්‍රී පුරුෂ භාවය
  qrCode: string;            // QR අංකය
  rehabPlan: string;         // පුණරුත්තාපන සැලසුම්
  createdByUid: string;
  createdByName: string;
  updatedByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type WelfareCategory = 'allowance' | 'equipment' | 'housing_aid' | 'rehabilitation';
export type WelfareStatus = 'requested' | 'approved' | 'disbursed' | 'completed' | 'rejected';

export interface WelfareActivity {
  id: string;
  beneficiaryId: string;
  beneficiaryName: string;
  beneficiaryNic: string;
  serviceCategory: WelfareCategory;
  serviceTitle: string;
  amountOrQty: string;
  numericAmount: number;
  status: WelfareStatus;
  dateIssued: string;
  remarks: string;
  handledByUid: string;
  handledByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorName: string;
  actorRole: EffectiveRole;
  actorTier: 'staff' | 'super_admin';
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt?: unknown;
}

export interface SystemSetting {
  spreadsheetId: string;
  sheetTitle: string;
  appsScriptUrl: string;
  lastSyncedAt: string;
  updatedByUid: string;
  updatedAt?: unknown;
}

export interface SheetColumnMapping {
  serialNo: number;
  fileNo: number;
  name: number;
  guardianName: number;
  address: number;
  disabilityStatus: number;
  phone: number;
  nic: number;
  dob: number;
  gender: number;
  qrCode: number;
  rehabPlan: number;
}
