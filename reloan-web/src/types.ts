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
