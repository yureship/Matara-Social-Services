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
  DivisionProgramRecord,
  EffectiveRole,
  SectionId,
  StaffMember,
  StaffRole,
  SuperAdminRecord,
  SystemSetting,
  VoluntaryOrg,
  WelfareActivity,
} from '../types';
import { ALL_SECTION_IDS, BOOTSTRAP_SUPER_ADMIN_EMAIL } from '../utils/sriLankaUtils';
import { db, handleFirestoreError, OperationType } from './firebase';

const clip = (val: string | undefined | null, max: number): string =>
  String(val ?? '').trim().slice(0, max);

const safeId = (prefix: string): string =>
  `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

export interface ResolvedIdentity {
  effectiveRole: EffectiveRole;
  isSuperAdmin: boolean;
  isSystemAdmin: boolean;
  isExecutiveOversight: boolean; // Divisional Secretary, Asst. DS, System Admin, Super Admin
  isActive: boolean;
  assignedSections: SectionId[];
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
      isListedSuperAdmin = false;
    }
  }

  if (isBootstrap || isListedSuperAdmin) {
    return {
      effectiveRole: 'super_admin',
      isSuperAdmin: true,
      isSystemAdmin: true,
      isExecutiveOversight: true,
      isActive: true,
      assignedSections: ALL_SECTION_IDS,
      staffProfile: null,
    };
  }

  const staffPath = `staff/${user.uid}`;
  try {
    const staffRef = doc(db, 'staff', user.uid);
    const snap = await getDoc(staffRef);
    if (snap.exists()) {
      const profile = snap.data() as StaffMember;
      // Sync Google profile photo automatically if active & empty
      if (profile.status === 'active' && !profile.photoURL && user.photoURL) {
        updateDoc(staffRef, {
          photoURL: clip(user.photoURL, 500),
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);
      }

      const isActive = profile.status === 'active';
      const isSystemAdmin = isActive && profile.role === 'system_admin';
      const isExecutive =
        isSystemAdmin ||
        (isActive &&
          (profile.role === 'divisional_secretary' || profile.role === 'assistant_ds'));

      const sections: SectionId[] = isExecutive
        ? ALL_SECTION_IDS
        : Array.isArray(profile.assignedSections)
        ? profile.assignedSections
        : profile.role === 'officer' && isActive
        ? ALL_SECTION_IDS
        : [];

      return {
        effectiveRole: profile.role,
        isSuperAdmin: false,
        isSystemAdmin,
        isExecutiveOversight: isExecutive,
        isActive,
        assignedSections: sections,
        staffProfile: {
          ...profile,
          photoURL: profile.photoURL || user.photoURL || '',
        },
      };
    }

    // First-time sign-in: register a pending subject officer request with zero permissions
    const newProfile: StaffMember = {
      uid: user.uid,
      email: clip(user.email, 200),
      displayName: clip(user.displayName || user.email || 'Officer', 150),
      designation: 'Subject Officer (Pending)',
      photoURL: clip(user.photoURL, 500),
      role: 'subject_officer',
      assignedSections: [],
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
      effectiveRole: 'subject_officer',
      isSuperAdmin: false,
      isSystemAdmin: false,
      isExecutiveOversight: false,
      isActive: false,
      assignedSections: [],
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
    const q = query(collection(db, path), limit(2500));
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Beneficiary));
    return rows.sort((a, b) => {
      const gnCmp = (a.gnDivision || '').localeCompare(b.gnDivision || '');
      if (gnCmp !== 0) return gnCmp;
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
      qrCode: clip(input.qrCode, 64),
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
      qrCode: clip(input.qrCode, 64),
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
  user: User,
  existingBeneficiaries: Beneficiary[] = []
): Promise<{ imported: number; skippedDuplicates: number }> {
  const path = 'beneficiaries';
  try {
    const seenKeys = new Set<string>();
    for (const ex of existingBeneficiaries) {
      const gn = clip(ex.gnDivision, 100).toLowerCase();
      const name = clip(ex.name, 150).toLowerCase();
      const nic = clip(ex.nic, 20).toUpperCase();
      const fileNo = clip(ex.fileNo, 64).toLowerCase();
      const serial = clip(ex.serialNo, 32).toLowerCase();
      if (nic) seenKeys.add(`nic|${gn}|${nic}`);
      if (fileNo && name) seenKeys.add(`file|${gn}|${fileNo}|${name}`);
      if (serial && name) seenKeys.add(`ser|${gn}|${serial}|${name}`);
    }

    const toInsert: BeneficiaryInput[] = [];
    let skippedDuplicates = 0;
    for (const row of rows) {
      const gn = clip(row.gnDivision || 'Other Matara DS GN', 100).toLowerCase();
      const name = clip(row.name || 'Unnamed', 150).toLowerCase();
      const nic = clip(row.nic, 20).toUpperCase();
      const fileNo = clip(row.fileNo, 64).toLowerCase();
      const serial = clip(row.serialNo, 32).toLowerCase();

      const isDup =
        (nic && seenKeys.has(`nic|${gn}|${nic}`)) ||
        (fileNo && name && seenKeys.has(`file|${gn}|${fileNo}|${name}`)) ||
        (serial && name && seenKeys.has(`ser|${gn}|${serial}|${name}`));

      if (isDup) {
        skippedDuplicates++;
        continue;
      }

      if (nic) seenKeys.add(`nic|${gn}|${nic}`);
      if (fileNo && name) seenKeys.add(`file|${gn}|${fileNo}|${name}`);
      if (serial && name) seenKeys.add(`ser|${gn}|${serial}|${name}`);
      toInsert.push(row);
    }

    let imported = 0;
    const chunkSize = 200;
    for (let i = 0; i < toInsert.length; i += chunkSize) {
      const chunk = toInsert.slice(i, i + chunkSize);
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
          qrCode: clip(input.qrCode, 64),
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
    return { imported, skippedDuplicates };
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

// --- Staff & 12-Section Access Management ---
export async function listStaffMembers(): Promise<StaffMember[]> {
  const path = 'staff';
  try {
    const q = query(collection(db, path), limit(250));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as StaffMember);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createStaffProfileByAdmin(params: {
  uid: string;
  email: string;
  displayName: string;
  designation: string;
  photoURL?: string;
  role: StaffRole;
  assignedSections: SectionId[];
}): Promise<void> {
  const path = `staff/${params.uid}`;
  const isExec =
    params.role === 'system_admin' ||
    params.role === 'divisional_secretary' ||
    params.role === 'assistant_ds';
  const isOfficerEditor = params.role === 'subject_officer' || params.role === 'section_head';

  try {
    await setDoc(doc(db, 'staff', params.uid), {
      uid: clip(params.uid, 128),
      email: clip(params.email, 200),
      displayName: clip(params.displayName, 150),
      designation: clip(params.designation || 'Subject Officer', 120),
      photoURL: clip(params.photoURL, 500),
      role: params.role,
      assignedSections: isExec ? ALL_SECTION_IDS : params.assignedSections.slice(0, 12),
      status: 'active',
      canCreateBeneficiary: isOfficerEditor || params.role === 'system_admin',
      canEditBeneficiary: isOfficerEditor || params.role === 'system_admin',
      canDeleteBeneficiary: isOfficerEditor || params.role === 'system_admin',
      canManageWelfare: isOfficerEditor || params.role === 'system_admin',
      canSyncSheets: params.role === 'section_head' || params.role === 'system_admin',
      canExportData: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateStaffMember(
  uid: string,
  updates: Partial<
    Pick<
      StaffMember,
      | 'displayName'
      | 'designation'
      | 'photoURL'
      | 'role'
      | 'assignedSections'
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
    if (typeof updates.photoURL === 'string') cleanUpdates.photoURL = clip(updates.photoURL, 500);
    if (Array.isArray(updates.assignedSections)) {
      cleanUpdates.assignedSections = Array.from(
        new Set(updates.assignedSections.map((s) => clip(s, 10)).filter(Boolean))
      ).slice(0, 12);
    }
    await updateDoc(doc(db, 'staff', uid), cleanUpdates);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateOwnPhotoUrl(uid: string, photoURL: string): Promise<void> {
  const path = `staff/${uid}`;
  try {
    await updateDoc(doc(db, 'staff', uid), {
      photoURL: clip(photoURL, 500),
      updatedAt: serverTimestamp(),
    });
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

// --- Hidden Super Admins ---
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

// --- Voluntary Organizations / NGOs CRUD (Act No. 31 of 1980) ---
export async function listVoluntaryOrgs(): Promise<VoluntaryOrg[]> {
  const path = 'voluntary_orgs';
  try {
    const q = query(collection(db, path), limit(500));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() } as VoluntaryOrg));
    return items.sort((a, b) => (a.orgName || '').localeCompare(b.orgName || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export type VoluntaryOrgInput = Omit<
  VoluntaryOrg,
  'id' | 'handledByUid' | 'handledByName' | 'createdAt' | 'updatedAt'
>;

export async function createVoluntaryOrg(
  input: VoluntaryOrgInput,
  user: User
): Promise<string> {
  const id = safeId('org');
  const path = `voluntary_orgs/${id}`;
  try {
    await setDoc(doc(db, 'voluntary_orgs', id), {
      orgName: clip(input.orgName, 180),
      regNo: clip(input.regNo, 64),
      regDate: clip(input.regDate, 20),
      address: clip(input.address, 300),
      gnDivision: clip(input.gnDivision, 100),
      registrationScope: input.registrationScope,
      presidentInfo: clip(input.presidentInfo, 180),
      secretaryInfo: clip(input.secretaryInfo, 180),
      treasurerInfo: clip(input.treasurerInfo, 180),
      auditReportStatus: clip(input.auditReportStatus, 100),
      actionPlanStatus: clip(input.actionPlanStatus, 100),
      progressReportStatus: clip(input.progressReportStatus, 100),
      lastAgmDate: clip(input.lastAgmDate, 64),
      status: input.status,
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

export async function updateVoluntaryOrg(
  id: string,
  input: Partial<VoluntaryOrgInput>
): Promise<void> {
  const path = `voluntary_orgs/${id}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (input.orgName !== undefined) payload.orgName = clip(input.orgName, 180);
    if (input.regNo !== undefined) payload.regNo = clip(input.regNo, 64);
    if (input.regDate !== undefined) payload.regDate = clip(input.regDate, 20);
    if (input.address !== undefined) payload.address = clip(input.address, 300);
    if (input.gnDivision !== undefined) payload.gnDivision = clip(input.gnDivision, 100);
    if (input.registrationScope !== undefined) payload.registrationScope = input.registrationScope;
    if (input.presidentInfo !== undefined) payload.presidentInfo = clip(input.presidentInfo, 180);
    if (input.secretaryInfo !== undefined) payload.secretaryInfo = clip(input.secretaryInfo, 180);
    if (input.treasurerInfo !== undefined) payload.treasurerInfo = clip(input.treasurerInfo, 180);
    if (input.auditReportStatus !== undefined) payload.auditReportStatus = clip(input.auditReportStatus, 100);
    if (input.actionPlanStatus !== undefined) payload.actionPlanStatus = clip(input.actionPlanStatus, 100);
    if (input.progressReportStatus !== undefined) payload.progressReportStatus = clip(input.progressReportStatus, 100);
    if (input.lastAgmDate !== undefined) payload.lastAgmDate = clip(input.lastAgmDate, 64);
    if (input.status !== undefined) payload.status = input.status;
    await updateDoc(doc(db, 'voluntary_orgs', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteVoluntaryOrg(id: string): Promise<void> {
  const path = `voluntary_orgs/${id}`;
  try {
    await deleteDoc(doc(db, 'voluntary_orgs', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Division Programs CRUD ---
export async function listDivisionPrograms(): Promise<DivisionProgramRecord[]> {
  const path = 'division_programs';
  try {
    const q = query(collection(db, path), limit(800));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() } as DivisionProgramRecord));
    return items.sort((a, b) => (b.recordDate || '').localeCompare(a.recordDate || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export type DivisionProgramInput = Omit<
  DivisionProgramRecord,
  'id' | 'handledByUid' | 'handledByName' | 'createdAt' | 'updatedAt'
>;

export async function createDivisionProgram(
  input: DivisionProgramInput,
  user: User
): Promise<string> {
  const id = safeId('prg');
  const path = `division_programs/${id}`;
  try {
    await setDoc(doc(db, 'division_programs', id), {
      programModule: input.programModule,
      referenceNo: clip(input.referenceNo || `PRG-${Date.now().toString().slice(-4)}`, 64),
      beneficiaryOrEntityName: clip(input.beneficiaryOrEntityName, 180),
      nicOrId: clip(input.nicOrId, 40),
      phone: clip(input.phone, 30),
      gnDivision: clip(input.gnDivision, 100),
      programDetail: clip(input.programDetail, 200),
      amountOrMetric: clip(input.amountOrMetric, 80),
      status: input.status,
      recordDate: clip(input.recordDate, 20),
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

export async function updateDivisionProgram(
  id: string,
  input: Partial<DivisionProgramInput>
): Promise<void> {
  const path = `division_programs/${id}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (input.programModule !== undefined) payload.programModule = input.programModule;
    if (input.referenceNo !== undefined) payload.referenceNo = clip(input.referenceNo, 64);
    if (input.beneficiaryOrEntityName !== undefined) {
      payload.beneficiaryOrEntityName = clip(input.beneficiaryOrEntityName, 180);
    }
    if (input.nicOrId !== undefined) payload.nicOrId = clip(input.nicOrId, 40);
    if (input.phone !== undefined) payload.phone = clip(input.phone, 30);
    if (input.gnDivision !== undefined) payload.gnDivision = clip(input.gnDivision, 100);
    if (input.programDetail !== undefined) payload.programDetail = clip(input.programDetail, 200);
    if (input.amountOrMetric !== undefined) payload.amountOrMetric = clip(input.amountOrMetric, 80);
    if (input.status !== undefined) payload.status = input.status;
    if (input.recordDate !== undefined) payload.recordDate = clip(input.recordDate, 20);
    if (input.remarks !== undefined) payload.remarks = clip(input.remarks, 500);
    await updateDoc(doc(db, 'division_programs', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteDivisionProgram(id: string): Promise<void> {
  const path = `division_programs/${id}`;
  try {
    await deleteDoc(doc(db, 'division_programs', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Shared & Per-Section Google Sheet Settings ---
export async function getSheetSetting(docId = 'sheet_config'): Promise<SystemSetting | null> {
  const path = `system_settings/${docId}`;
  try {
    const snap = await getDoc(doc(db, 'system_settings', docId));
    return snap.exists() ? (snap.data() as SystemSetting) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function listAllSheetSettings(): Promise<Record<string, SystemSetting>> {
  const path = 'system_settings';
  try {
    const q = query(collection(db, path), limit(25));
    const snap = await getDocs(q);
    const out: Record<string, SystemSetting> = {};
    snap.docs.forEach((d) => {
      out[d.id] = d.data() as SystemSetting;
    });
    return out;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveSheetSetting(
  setting: Omit<SystemSetting, 'updatedByUid' | 'updatedAt'>,
  user: User,
  docId = 'sheet_config'
): Promise<void> {
  const path = `system_settings/${docId}`;
  try {
    const cleanTabs = Array.isArray(setting.discoveredTabs)
      ? Array.from(new Set(setting.discoveredTabs.map((t) => clip(t, 120)).filter(Boolean))).slice(0, 100)
      : undefined;

    await setDoc(doc(db, 'system_settings', docId), {
      ...(setting.sectionId ? { sectionId: clip(setting.sectionId, 16) } : {}),
      ...(setting.ownerEmail ? { ownerEmail: clip(setting.ownerEmail, 200) } : {}),
      spreadsheetId: clip(setting.spreadsheetId, 200),
      sheetTitle: clip(setting.sheetTitle, 120),
      appsScriptUrl: clip(setting.appsScriptUrl, 350),
      ...(cleanTabs ? { discoveredTabs: cleanTabs } : {}),
      lastSyncedAt: clip(setting.lastSyncedAt, 64),
      updatedByUid: user.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
