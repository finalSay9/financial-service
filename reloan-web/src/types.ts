export type StaffRole = 'LOAN_OFFICER' | 'ACCOUNTANT' | 'COMPLIANCE_OFFICER' | 'SUPER_ADMIN';

export interface SessionStaff {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
}

export interface Staff extends SessionStaff {
  phone: string | null;
  isActive: boolean;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  createdById: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  mustChangePassword: boolean;
  staff: SessionStaff;
}

// ---------- Borrowers & KYC ----------
export type KycStatus = 'PENDING' | 'NEEDS_REVIEW' | 'VERIFIED' | 'REJECTED';
export type KycDocumentType = 'NATIONAL_ID' | 'PASSPORT' | 'DRIVERS_LICENSE' | 'OTHER';

export interface BorrowerProfile {
  id: string;
  name: string;
  phone: string;
  phoneVerifiedAt: string | null;
  email: string | null;
  address: string;
  occupation: string;
  kycStatus: KycStatus;
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BorrowerDetail extends BorrowerProfile {
  _count: { loans: number };
  kycVerifications: {
    id: string; status: KycStatus; method: 'SYSTEM' | 'MANUAL'; documentType: KycDocumentType;
    createdAt: string; verifiedAt: string | null; failureReason: string | null;
  }[];
}

export interface KycQueueItem {
  id: string;
  status: KycStatus;
  method: 'SYSTEM' | 'MANUAL';
  provider: string | null;
  confidence: string | null;
  documentType: KycDocumentType;
  failureReason: string | null;
  createdAt: string;
  borrower: { id: string; name: string; phone: string };
}

export interface KycDetail {
  id: string;
  status: KycStatus;
  method: 'SYSTEM' | 'MANUAL';
  documentType: KycDocumentType;
  confidence: string | null;
  failureReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
  documentNumber: string | null;
  borrower: { id: string; name: string; phone: string; address: string; occupation: string };
}

export interface KycHistoryItem {
  id: string;
  documentType: KycDocumentType;
  status: KycStatus;
  failureReason: string | null;
  createdAt: string;
  verifiedAt: string | null;
}

export interface BorrowerLoginResponse {
  accessToken: string;
  refreshToken: string;
  borrower: { id: string; name: string; phone: string; kycStatus: KycStatus };
}

export const DOCUMENT_LABELS: Record<KycDocumentType, string> = {
  NATIONAL_ID: 'National ID',
  PASSPORT: 'Passport',
  DRIVERS_LICENSE: "Driver's licence",
  OTHER: 'Other document',
};

// Borrower-facing wording (staff see the raw status names)
export const KYC_LABELS: Record<KycStatus, string> = {
  PENDING: 'Submitted',
  NEEDS_REVIEW: 'Under review',
  VERIFIED: 'Verified',
  REJECTED: 'Not approved',
};
