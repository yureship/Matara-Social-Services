export type AppLanguage = 'si' | 'en' | 'ta';
export type ThemeMode = 'light' | 'dark';

export type SectionId =
  | '01'
  | '02'
  | '03'
  | '04'
  | '05'
  | '06'
  | '07'
  | '08'
  | '09'
  | '10'
  | '11'
  | '12';

export type StaffRole =
  | 'officer'
  | 'subject_officer'
  | 'section_head'
  | 'divisional_secretary'
  | 'assistant_ds'
  | 'system_admin';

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
  photoURL?: string;
  role: StaffRole;
  assignedSections?: SectionId[];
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
  serialNo: string;
  fileNo: string;
  name: string;
  guardianName: string;
  address: string;
  gnDivision: string;
  disabilityStatus: string;
  beneficiaryGroup: BeneficiaryGroup;
  phone: string;
  nic: string;
  dob: string;
  gender: GenderOption;
  qrCode: string;
  rehabPlan: string;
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

export type VoluntaryOrgScope = 'ds' | 'district' | 'national' | 'foreign';
export type VoluntaryOrgStatus = 'active' | 'pending_renewal' | 'inactive';

export interface VoluntaryOrg {
  id: string;
  orgName: string;
  regNo: string;
  regDate: string;
  address: string;
  gnDivision: string;
  registrationScope: VoluntaryOrgScope;
  presidentInfo: string;
  secretaryInfo: string;
  treasurerInfo: string;
  auditReportStatus: string;
  actionPlanStatus: string;
  progressReportStatus: string;
  lastAgmDate: string;
  status: VoluntaryOrgStatus;
  handledByUid: string;
  handledByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type DivisionProgramModule =
  | 'nutrition'
  | 'preschool'
  | 'preschool_breakfast'
  | 'guru_abhimani'
  | 'women_dev'
  | 'child_protection'
  | 'medical_destitute'
  | 'vocational_livelihood'
  | 'field_inspection';

export type DivisionProgramStatus = 'pending' | 'verified' | 'active' | 'completed' | 'referred';

export interface DivisionProgramRecord {
  id: string;
  programModule: DivisionProgramModule;
  referenceNo: string;
  beneficiaryOrEntityName: string;
  nicOrId: string;
  phone: string;
  gnDivision: string;
  programDetail: string;
  amountOrMetric: string;
  status: DivisionProgramStatus;
  recordDate: string;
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
  sectionId?: string;
  ownerEmail?: string;
  spreadsheetId: string;
  sheetTitle: string;
  appsScriptUrl: string;
  discoveredTabs?: string[];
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
