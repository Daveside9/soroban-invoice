// ── Invoice Status ────────────────────────────────────────────────────────────

export enum InvoiceStatus {
  Draft = 0,
  Funded = 1,
  InProgress = 2,
  UnderReview = 3,
  Disputed = 4,
  Completed = 5,
  Cancelled = 6,
  Refunded = 7,
}

export const InvoiceStatusLabel: Record<InvoiceStatus, string> = {
  [InvoiceStatus.Draft]: 'Draft',
  [InvoiceStatus.Funded]: 'Funded',
  [InvoiceStatus.InProgress]: 'In Progress',
  [InvoiceStatus.UnderReview]: 'Under Review',
  [InvoiceStatus.Disputed]: 'Disputed',
  [InvoiceStatus.Completed]: 'Completed',
  [InvoiceStatus.Cancelled]: 'Cancelled',
  [InvoiceStatus.Refunded]: 'Refunded',
};

// ── Core Data Types ───────────────────────────────────────────────────────────

export interface Invoice {
  id: bigint;
  freelancer: string;
  client: string;
  token: string;
  title: string;
  description: string;
  totalAmount: bigint;
  fundedAmount: bigint;
  releasedAmount: bigint;
  status: InvoiceStatus;
  createdAt: bigint;
  dueDate: bigint;
  milestoneCount: number;
}

export interface Milestone {
  invoiceId: bigint;
  index: number;
  title: string;
  amount: bigint;
  released: boolean;
  submitted: boolean;
  approved: boolean;
}

export interface Dispute {
  invoiceId: bigint;
  raisedBy: string;
  reason: string;
  raisedAt: bigint;
  resolved: boolean;
  resolution: string;
  refundPct: number;
}

export interface InvoiceSummary {
  invoice: Invoice;
  milestones: Milestone[];
  dispute: Dispute | null;
}

export interface PlatformStats {
  totalInvoices: bigint;
  totalFunded: bigint;
  totalReleased: bigint;
  activeInvoices: number;
  completedInvoices: number;
  disputedInvoices: number;
}

export interface TransactionHistoryEntry {
  id: string;
  date: string;
  eventType: string;
  invoiceId: bigint | null;
  amount: bigint | null;
  txHash: string;
}

// ── Wallet ────────────────────────────────────────────────────────────────────

export interface WalletState {
  address: string | null;
  isConnected: boolean;
  isConnecting: boolean;
  network: string | null;
  error: string | null;
}

// ── Contract Config ───────────────────────────────────────────────────────────

export interface ContractConfig {
  contractId: string;
  networkPassphrase: string;
  rpcUrl: string;
}

// ── Form Types ────────────────────────────────────────────────────────────────

export interface MilestoneForm {
  title: string;
  amount: string; // string for form input, parsed to bigint on submit
}

export interface CreateInvoiceForm {
  clientAddress: string;
  title: string;
  description: string;
  totalAmount: string;
  dueDate: string; // ISO date string
  milestones: MilestoneForm[];
}

// ── UI Helpers ────────────────────────────────────────────────────────────────

export type UserRole = 'freelancer' | 'client' | 'admin' | 'observer';

export interface ActionButton {
  label: string;
  variant: 'primary' | 'secondary' | 'danger' | 'success' | 'outline';
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
}
