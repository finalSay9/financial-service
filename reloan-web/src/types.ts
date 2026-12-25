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

// ---------- Loans (money is always a string like "1332.00") ----------
export type LoanStatus = 'PENDING' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'DISBURSED' | 'CLOSED' | 'DEFAULTED' | 'CANCELLED';
export type InterestType = 'FLAT' | 'REDUCING_BALANCE';
export type TermUnit = 'WEEKS' | 'MONTHS';
export type RepaymentFrequency = 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY';
export type FeeType = 'FIXED' | 'PERCENTAGE';

export interface LoanProduct {
  id: string; name: string; description: string | null; currency: string;
  minAmount: string; maxAmount: string; interestRate: string; interestType: InterestType;
  minTermValue: number; maxTermValue: number; termUnit: TermUnit; repaymentFrequency: RepaymentFrequency;
  processingFeeType: FeeType; processingFeeAmount: string; processingFeeRate: string;
  lateFeeType: FeeType; lateFeeAmount: string; lateFeeRate: string; gracePeriodDays: number; isActive: boolean;
}

export interface LoanListItem {
  id: string; loanNumber: string; amount: string; currency: string; status: LoanStatus; purpose: string;
  totalPayable: string; termValue: number; termUnit: TermUnit; numberOfInstallments: number;
  repaymentFrequency: RepaymentFrequency; interestRate: string; createdAt: string;
  firstPaymentDueAt: string | null; maturityDate: string | null;
  product: { id: string; name: string };
  borrower?: { id: string; name: string; phone: string; avatarUrl?: string | null };
}

export interface ScheduleRow {
  installmentNumber: number; dueDate: string; principalAmount: string; interestAmount: string; feeAmount: string;
  penaltyAmount: string; penaltyPaid: string; amountDue: string; amountPaid: string; remainingBalance: string; status: string; paidAt: string | null;
}
export interface PreviewRow { installmentNumber: number; dueDate: string; principal: string; interest: string; fee: string; total: string }

export interface LoanSummary {
  totalPaid: string; outstanding: string;
  nextDue: { installmentNumber: number; dueDate: string; amount: string } | null;
}

export interface HistoryItem {
  fromStatus?: LoanStatus | null; toStatus: LoanStatus; reason: string | null; createdAt: string;
  actorType?: string; actorStaff?: { id: string; name: string } | null;
}

export interface LoanDetail extends LoanListItem {
  notes: string | null; interestType: InterestType; totalInterest: string; totalFees: string;
  rejectionReason: string | null; approvedAt: string | null; disbursedAt: string | null; closedAt: string | null;
  repayments: ScheduleRow[]; statusHistory: HistoryItem[]; summary: LoanSummary; schedulePreview: PreviewRow[] | null;
}

export interface Txn {
  id: string; type: string; status: string; amount: string; reference: string; providerRef: string | null;
  initiatedByType: string; createdAt: string; processedAt: string | null; metadata?: Record<string, unknown> | null;
}
export interface AdminLoanDetail extends LoanDetail {
  borrower: { id: string; name: string; phone: string; address: string; occupation: string; kycStatus: KycStatus };
  transactions: Txn[];
}

export interface Quote {
  product: { id: string; name: string }; currency: string; amount: string; termValue: number; termUnit: TermUnit;
  repaymentFrequency: RepaymentFrequency; interestRate: string; interestType: InterestType;
  numberOfInstallments: number; processingFee: string; totalInterest: string; totalFees: string; totalPayable: string;
  installments: PreviewRow[];
}

export interface PaymentResult {
  replayed: boolean; transaction: { reference: string; amount: string };
  loanStatus?: LoanStatus; outstandingAfter?: string;
}

// ---------- Dashboard + notifications ----------
export interface Stats {
  currency: string; activeLoans: number; outstanding: string; disbursedThisMonth: string; collectedThisMonth: string;
  collectionRate: number | null;
  overdue: { count: number; amount: string };
  dueNext7Days: { count: number; amount: string };
  queues: { pendingApplications: number; awaitingDisbursement: number; kycReview: number };
  weeklyCollections: { weekStart: string; amount: string }[];
}

export interface NotificationItem { id: string; type: string; title: string; message: string; readAt: string | null; createdAt: string }
export interface NotificationsResponse { items: NotificationItem[]; unreadCount: number }

export interface PaymentStatusView {
  id: string; loanId: string; reference: string; amount: string; status: 'PENDING' | 'SUCCESS' | 'FAILED' | 'REVERSED';
  createdAt: string; processedAt: string | null; failureReason: string | null;
  instructions?: string; checkoutUrl?: string | null;
}

// ---------- Reports ----------
export interface ArrearsReport {
  currency: string; asOf: string; par: number | null; totalOutstanding: string;
  buckets: { bucket: '1-30' | '31-60' | '61-90' | '90+'; loans: number; overdueAmount: string; outstanding: string }[];
  loans: {
    loanId: string; loanNumber: string; borrower: { id: string; name: string; phone: string };
    daysPastDue: number; bucket: string; overdueAmount: string; outstanding: string;
  }[];
}
export interface BorrowerTxn { id: string; type: 'DISBURSEMENT' | 'REPAYMENT' | string; amount: string; reference: string; createdAt: string }

export interface BorrowerListItem extends BorrowerProfile { _count: { loans: number } }
