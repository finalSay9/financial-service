// Mock data shaped like the Prisma schema. Replace with API calls.
export type LoanStatus =
  | 'PENDING' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED'
  | 'DISBURSED' | 'CLOSED' | 'DEFAULTED' | 'CANCELLED';

export interface Loan {
  id: string;
  loanNumber: string;
  borrower: string;
  product: string;
  amount: number;
  paid: number;
  total: number;
  status: LoanStatus;
  nextDue: string;
}

export const loans: Loan[] = [
  { id: '1', loanNumber: 'LN-2026-000124', borrower: 'Peter Banda', product: 'Business Starter', amount: 1200, paid: 640, total: 1380, status: 'DISBURSED', nextDue: '2026-12-22' },
  { id: '2', loanNumber: 'LN-2026-000125', borrower: 'Grace Phiri', product: 'Farm Inputs', amount: 800, paid: 0, total: 920, status: 'UNDER_REVIEW', nextDue: '2027-01-05' },
  { id: '3', loanNumber: 'LN-2026-000126', borrower: 'Chikondi Mwale', product: 'Emergency Cash', amount: 300, paid: 120, total: 345, status: 'DEFAULTED', nextDue: '2026-12-01' },
  { id: '4', loanNumber: 'LN-2026-000127', borrower: 'Tadala Chirwa', product: 'Business Starter', amount: 2000, paid: 2300, total: 2300, status: 'CLOSED', nextDue: '2026-11-18' },
  { id: '5', loanNumber: 'LN-2026-000128', borrower: 'Yamikani Kamanga', product: 'School Fees', amount: 450, paid: 0, total: 517, status: 'APPROVED', nextDue: '2027-01-12' },
  { id: '6', loanNumber: 'LN-2026-000129', borrower: 'Limbani Tembo', product: 'Farm Inputs', amount: 950, paid: 310, total: 1090, status: 'DISBURSED', nextDue: '2026-12-19' },
];

export const weeklyCollections = [
  { label: 'W1', value: 62 }, { label: 'W2', value: 78 }, { label: 'W3', value: 55 },
  { label: 'W4', value: 91 }, { label: 'W5', value: 84 }, { label: 'W6', value: 97 },
];

export const borrowers = [
  { id: 'b1', name: 'Peter Banda', phone: '+265991234567', occupation: 'Software engineer', kyc: 'VERIFIED' },
  { id: 'b2', name: 'Grace Phiri', phone: '+265881234567', occupation: 'Farmer', kyc: 'NEEDS_REVIEW' },
  { id: 'b3', name: 'Chikondi Mwale', phone: '+265995551212', occupation: 'Trader', kyc: 'VERIFIED' },
  { id: 'b4', name: 'Yamikani Kamanga', phone: '+265884441010', occupation: 'Teacher', kyc: 'PENDING' },
  { id: 'b5', name: 'Limbani Tembo', phone: '+265998887766', occupation: 'Tailor', kyc: 'REJECTED' },
];
