import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AuditLogEntry,
  Beneficiary,
  EffectiveRole,
  StaffMember,
  SuperAdminRecord,
  SystemSetting,
  WelfareActivity,
} from '../types';
import { BOOTSTRAP_SUPER_ADMIN_EMAIL } from '../utils/sriLankaUtils';
import { db, handleFirestoreError, OperationType } from './firebase';

const clip = (val: string | undefined | null, max: number): string =>
  String(val ?? '').trim().slice(0, max);

const safeId = (prefix: string): string =>
  `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

export interface ResolvedIdentity {
  effectiveRole: EffectiveRole;
  isSuperAdmin: boolean;
  isSystemAdmin: boolean;
  isActive: boolean;
  staffProfile: StaffMember | null;
}

export async function resolveUserIdentity(user: User): Promise<ResolvedIdentity> {
  const email = (user.email || '').toLowerCase();
  const isBootstrap = email === BOOTSTRAP_SUPER_ADMIN_EMAIL.toLowerCase();

  let isListedSuperAdmin = false;
  if (!isBootstrap) {
    try {
      const saSnap = await getDoc(doc(db, 'super_admins', user.uid));
      isListedSuperAdmin = saSnap.exists();
    } catch {
      // Non-super-admins receive permission-denied on /super_admins; treat as false
      isListedSuperAdmin = false;
    }
  }

  if (isBootstrap || isListedSuperAdmin) {
    return {
      effectiveRole: 'super_admin',
      isSuperAdmin: true,
      isSystemAdmin: true,
      isActive: true,
      staffProfile: null,
    };
  }

  const staffPath = `staff/${user.uid}`;
  try {
    const staffRef = doc(db, 'staff', user.uid);
    const snap = await getDoc(staffRef);
    if (snap.exists()) {
      const profile = snap.data() as StaffMember;
      return {
        effectiveRole: profile.role,
        isSuperAdmin: false,
        isSystemAdmin: profile.status === 'active' && profile.role === 'system_admin',
        isActive: profile.status === 'active',
        staffProfile: profile,
      };
    }

    // First-time officer sign-in: register a pending officer request with zero permissions
    const newProfile: StaffMember = {
      uid: user.uid,
      email: clip(user.email, 200),
      displayName: clip(user.displayName || user.email || 'Officer', 150),
      designation: 'Social Services Officer (Pending)',
      role: 'officer',
      status: 'pending',
      canCreateBeneficiary: false,
      canEditBeneficiary: false,
      canDeleteBeneficiary: false,
      canManageWelfare: false,
      canSyncSheets: false,
      canExportData: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(staffRef, newProfile);
    return {
      effectiveRole: 'officer',
      isSuperAdmin: false,
      isSystemAdmin: false,
      isActive: false,
      staffProfile: newProfile,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, staffPath);
  }
}

// --- Audit Logging ---
export async function logAuditAction(params: {
  user: User;
  identity: ResolvedIdentity;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
}) {
  const { user, identity, action, targetType, targetId, details } = params;
  const logId = safeId('log');
  const path = `audit_logs/${logId}`;
  try {
    await setDoc(doc(db, 'audit_logs', logId), {
      actorUid: user.uid,
      actorEmail: clip(user.email, 200),
      actorName: clip(user.displayName || user.email || 'User', 150),
      actorRole: identity.effectiveRole,
      actorTier: identity.isSuperAdmin ? 'super_admin' : 'staff',
      action: clip(action, 120),
      targetType: clip(targetType, 64),
      targetId: clip(targetId, 128),
      details: clip(details, 500),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function listAuditLogs(isSuperAdmin: boolean): Promise<AuditLogEntry[]> {
  const path = 'audit_logs';
  try {
    const q = isSuperAdmin
      ? query(collection(db, path), limit(150))
      : query(collection(db, path), where('actorTier', '==', 'staff'), limit(150));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() } as AuditLogEntry));
    return items.sort((a, b) => {
      const ta = (a.createdAt as { seconds?: number })?.seconds ?? 0;
      const tb = (b.createdAt as { seconds?: number })?.seconds ?? 0;
      return tb - ta;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

// --- Beneficiaries CRUD ---
export async function listBeneficiaries(): Promise<Beneficiary[]> {
  const path = 'beneficiaries';
  try {
    const q = query(collection(db, path), limit(500));
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Beneficiary));
    return rows.sort((a, b) => {
      const na = parseInt(a.serialNo, 10);
      const nb = parseInt(b.serialNo, 10);
      if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
      return a.serialNo.localeCompare(b.serialNo);
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export type BeneficiaryInput = Omit<
  Beneficiary,
  'id' | 'createdByUid' | 'createdByName' | 'updatedByUid' | 'createdAt' | 'updatedAt'
>;

export async function createBeneficiary(
  input: BeneficiaryInput,
  user: User
): Promise<string> {
  const id = safeId('ben');
  const path = `beneficiaries/${id}`;
  try {
    await setDoc(doc(db, 'beneficiaries', id), {
      serialNo: clip(input.serialNo || '1', 32),
      fileNo: clip(input.fileNo || `MTR-${Date.now().toString().slice(-4)}`, 64),
      name: clip(input.name, 150),
      guardianName: clip(input.guardianName, 150),
      address: clip(input.address || 'Matara', 300),
      gnDivision: clip(input.gnDivision || 'Matara Fort (කොටුව)', 100),
      disabilityStatus: clip(input.disabilityStatus || 'Unspecified', 120),
      beneficiaryGroup: input.beneficiaryGroup,
      phone: clip(input.phone, 30),
      nic: clip(input.nic, 20),
      dob: clip(input.dob, 20),
      gender: input.gender,
      qrCode: clip(input.qrCode || `MTR-SS-${Date.now().toString().slice(-5)}`, 64),
      rehabPlan: clip(input.rehabPlan, 500),
      createdByUid: user.uid,
      createdByName: clip(user.displayName || user.email || 'Officer', 150),
      updatedByUid: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateBeneficiary(
  id: string,
  input: BeneficiaryInput,
  user: User
): Promise<void> {
  const path = `beneficiaries/${id}`;
  try {
    await updateDoc(doc(db, 'beneficiaries', id), {
      serialNo: clip(input.serialNo || '1', 32),
      fileNo: clip(input.fileNo || '-', 64),
      name: clip(input.name, 150),
      guardianName: clip(input.guardianName, 150),
      address: clip(input.address || 'Matara', 300),
      gnDivision: clip(input.gnDivision, 100),
      disabilityStatus: clip(input.disabilityStatus || 'Unspecified', 120),
      beneficiaryGroup: input.beneficiaryGroup,
      phone: clip(input.phone, 30),
      nic: clip(input.nic, 20),
      dob: clip(input.dob, 20),
      gender: input.gender,
      qrCode: clip(input.qrCode || `MTR-SS-${id.slice(-5)}`, 64),
      rehabPlan: clip(input.rehabPlan, 500),
      updatedByUid: user.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteBeneficiary(id: string): Promise<void> {
  const path = `beneficiaries/${id}`;
  try {
    await deleteDoc(doc(db, 'beneficiaries', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function batchImportBeneficiaries(
  rows: BeneficiaryInput[],
  user: User
): Promise<number> {
  const path = 'beneficiaries';
  try {
    let imported = 0;
    const chunkSize = 200;
    for (let i = 0; i < rows.length; i += chunkSize) {
      const chunk = rows.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      for (const input of chunk) {
        const id = safeId('ben');
        batch.set(doc(db, 'beneficiaries', id), {
          serialNo: clip(input.serialNo || String(imported + 1), 32),
          fileNo: clip(input.fileNo || `SH-${imported + 1}`, 64),
          name: clip(input.name || 'Unnamed', 150),
          guardianName: clip(input.guardianName, 150),
          address: clip(input.address || 'Matara', 300),
          gnDivision: clip(input.gnDivision || 'Other Matara DS GN', 100),
          disabilityStatus: clip(input.disabilityStatus || 'Not Specified', 120),
          beneficiaryGroup: input.beneficiaryGroup,
          phone: clip(input.phone, 30),
          nic: clip(input.nic, 20),
          dob: clip(input.dob, 20),
          gender: input.gender,
          qrCode: clip(input.qrCode || `MTR-SS-${Date.now().toString().slice(-4)}${imported}`, 64),
          rehabPlan: clip(input.rehabPlan, 500),
          createdByUid: user.uid,
          createdByName: clip(user.displayName || user.email || 'Officer', 150),
          updatedByUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        imported++;
      }
      await batch.commit();
    }
    return imported;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// --- Welfare Activities CRUD ---
export async function listWelfareActivities(): Promise<WelfareActivity[]> {
  const path = 'welfare_activities';
  try {
    const q = query(collection(db, path), limit(500));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() } as WelfareActivity));
    return items.sort((a, b) => (b.dateIssued || '').localeCompare(a.dateIssued || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export type WelfareInput = Omit<
  WelfareActivity,
  'id' | 'handledByUid' | 'handledByName' | 'createdAt' | 'updatedAt'
>;

export async function createWelfareActivity(
  input: WelfareInput,
  user: User
): Promise<string> {
  const id = safeId('wel');
  const path = `welfare_activities/${id}`;
  try {
    await setDoc(doc(db, 'welfare_activities', id), {
      beneficiaryId: clip(input.beneficiaryId, 128),
      beneficiaryName: clip(input.beneficiaryName, 150),
      beneficiaryNic: clip(input.beneficiaryNic, 20),
      serviceCategory: input.serviceCategory,
      serviceTitle: clip(input.serviceTitle, 150),
      amountOrQty: clip(input.amountOrQty, 64),
      numericAmount: Math.max(0, Number(input.numericAmount) || 0),
      status: input.status,
      dateIssued: clip(input.dateIssued, 20),
      remarks: clip(input.remarks, 500),
      handledByUid: user.uid,
      handledByName: clip(user.displayName || user.email || 'Officer', 150),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateWelfareActivity(
  id: string,
  input: Partial<WelfareInput>
): Promise<void> {
  const path = `welfare_activities/${id}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (input.beneficiaryName !== undefined) payload.beneficiaryName = clip(input.beneficiaryName, 150);
    if (input.beneficiaryNic !== undefined) payload.beneficiaryNic = clip(input.beneficiaryNic, 20);
    if (input.serviceCategory !== undefined) payload.serviceCategory = input.serviceCategory;
    if (input.serviceTitle !== undefined) payload.serviceTitle = clip(input.serviceTitle, 150);
    if (input.amountOrQty !== undefined) payload.amountOrQty = clip(input.amountOrQty, 64);
    if (input.numericAmount !== undefined) payload.numericAmount = Math.max(0, Number(input.numericAmount) || 0);
    if (input.status !== undefined) payload.status = input.status;
    if (input.dateIssued !== undefined) payload.dateIssued = clip(input.dateIssued, 20);
    if (input.remarks !== undefined) payload.remarks = clip(input.remarks, 500);

    await updateDoc(doc(db, 'welfare_activities', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteWelfareActivity(id: string): Promise<void> {
  const path = `welfare_activities/${id}`;
  try {
    await deleteDoc(doc(db, 'welfare_activities', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Staff & Access Management ---
export async function listStaffMembers(): Promise<StaffMember[]> {
  const path = 'staff';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as StaffMember);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function updateStaffMember(
  uid: string,
  updates: Partial<
    Pick<
      StaffMember,
      | 'displayName'
      | 'designation'
      | 'role'
      | 'status'
      | 'canCreateBeneficiary'
      | 'canEditBeneficiary'
      | 'canDeleteBeneficiary'
      | 'canManageWelfare'
      | 'canSyncSheets'
      | 'canExportData'
    >
  >
): Promise<void> {
  const path = `staff/${uid}`;
  try {
    const cleanUpdates: Record<string, unknown> = { ...updates, updatedAt: serverTimestamp() };
    if (typeof updates.displayName === 'string') cleanUpdates.displayName = clip(updates.displayName, 150);
    if (typeof updates.designation === 'string') cleanUpdates.designation = clip(updates.designation, 120);
    await updateDoc(doc(db, 'staff', uid), cleanUpdates);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteStaffMember(uid: string): Promise<void> {
  const path = `staff/${uid}`;
  try {
    await deleteDoc(doc(db, 'staff', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Hidden Super Admins (Strictly invisible to System Admins & Officers) ---
export async function listSuperAdmins(): Promise<SuperAdminRecord[]> {
  const path = 'super_admins';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as SuperAdminRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addSuperAdmin(params: {
  uid: string;
  email: string;
  displayName: string;
  addedByUid: string;
}): Promise<void> {
  const path = `super_admins/${params.uid}`;
  try {
    await setDoc(doc(db, 'super_admins', params.uid), {
      uid: clip(params.uid, 128),
      email: clip(params.email, 200),
      displayName: clip(params.displayName, 150),
      addedBy: clip(params.addedByUid, 128),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function removeSuperAdmin(uid: string): Promise<void> {
  const path = `super_admins/${uid}`;
  try {
    await deleteDoc(doc(db, 'super_admins', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Shared Sheet Settings ---
export async function getSheetSetting(): Promise<SystemSetting | null> {
  const path = 'system_settings/sheet_config';
  try {
    const snap = await getDoc(doc(db, 'system_settings', 'sheet_config'));
    return snap.exists() ? (snap.data() as SystemSetting) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveSheetSetting(
  setting: Omit<SystemSetting, 'updatedByUid' | 'updatedAt'>,
  user: User
): Promise<void> {
  const path = 'system_settings/sheet_config';
  try {
    await setDoc(doc(db, 'system_settings', 'sheet_config'), {
      spreadsheetId: clip(setting.spreadsheetId, 200),
      sheetTitle: clip(setting.sheetTitle, 120),
      appsScriptUrl: clip(setting.appsScriptUrl, 350),
      lastSyncedAt: clip(setting.lastSyncedAt, 64),
      updatedByUid: user.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
