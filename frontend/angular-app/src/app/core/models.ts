export type LoanType = 'PERSONAL' | 'HOME' | 'CAR' | 'EDUCATION' | 'OTHER';
export type LoanStatus = 'ACTIVE' | 'CLOSED';
export type InstallmentStatus = 'PENDING' | 'PAID';

export const LOAN_TYPES: LoanType[] = ['PERSONAL', 'HOME', 'CAR', 'EDUCATION', 'OTHER'];

export type Role = 'CUSTOMER' | 'ADMIN';
export type BankType = 'PUBLIC' | 'PRIVATE' | 'NBFC' | 'COOP';

export const BANK_TYPES: BankType[] = ['PUBLIC', 'PRIVATE', 'NBFC', 'COOP'];

export interface AuthResponse {
  token: string;
  userId: number;
  username: string;
  fullName: string;
  /** Missing in sessions stored before roles existed; treated as CUSTOMER. */
  role?: Role;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface RegisterRequest {
  username: string;
  fullName: string;
  password: string;
}

export interface Loan {
  id: number;
  lenderName: string;
  loanType: LoanType;
  principal: number;
  annualInterestRate: number;
  tenureMonths: number;
  startDate: string;
  emiAmount: number;
  status: LoanStatus;
  paidInstallments: number;
  outstandingPrincipal: number;
  nextDueDate: string | null;
}

export interface Installment {
  installmentNo: number;
  dueDate: string;
  emiAmount: number;
  principalComponent: number;
  interestComponent: number;
  balanceAfter: number;
  status: InstallmentStatus;
  paidDate: string | null;
}

export interface LoanDetail {
  loan: Loan;
  installments: Installment[];
  totalInterest: number;
  totalPayable: number;
}

export interface LoanRequest {
  lenderName: string;
  loanType: LoanType;
  principal: number;
  annualInterestRate: number;
  tenureMonths: number;
  startDate: string;
}

export interface PrepaymentResult {
  outstandingBefore: number;
  extraPayment: number;
  outstandingAfter: number;
  remainingMonthsBefore: number;
  remainingMonthsAfter: number;
  monthsSaved: number;
  interestBefore: number;
  interestAfter: number;
  interestSaved: number;
}

export interface Due {
  loanId: number;
  lenderName: string;
  installmentNo: number;
  dueDate: string;
  amount: number;
  overdue: boolean;
}

export interface Summary {
  activeLoans: number;
  closedLoans: number;
  totalOutstanding: number;
  totalMonthlyEmi: number;
  dueSoonCount: number;
}

export interface Bank {
  id: number;
  name: string;
  shortCode: string;
  bankType: BankType;
  baseRate: number;
}

export interface BankRequest {
  name: string;
  shortCode: string;
  bankType: BankType;
  baseRate: number;
}

export interface UserSummary {
  id: number;
  username: string;
  fullName: string;
  role: Role;
  createdAt: string;
}

export interface AdminLoan {
  userId: number;
  loan: Loan;
}

export interface AdminLoanDetail {
  userId: number;
  detail: LoanDetail;
}

export interface Breakdown {
  label: string;
  loans: number;
  outstanding: number;
}

export interface AdminSummary {
  totalLoans: number;
  activeLoans: number;
  closedLoans: number;
  customersWithLoans: number;
  totalDisbursed: number;
  totalOutstanding: number;
  totalMonthlyEmi: number;
  overdueInstallments: number;
  overdueAmount: number;
  byType: Breakdown[];
  byLender: Breakdown[];
}

/** Emoji and colour used for each loan type across the app. */
export const LOAN_TYPE_META: Record<LoanType, { icon: string; label: string; color: string }> = {
  PERSONAL: { icon: '👤', label: 'Personal', color: '#6366f1' },
  HOME: { icon: '🏠', label: 'Home', color: '#0ea5e9' },
  CAR: { icon: '🚗', label: 'Car', color: '#f59e0b' },
  EDUCATION: { icon: '🎓', label: 'Education', color: '#10b981' },
  OTHER: { icon: '✨', label: 'Other', color: '#ec4899' },
};
