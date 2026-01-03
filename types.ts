
export interface ReceiptItem {
  id: string;
  name: string;
  price: number;
  assignedTo: string[]; // List of names
}

export interface ReceiptData {
  id: string;
  name: string;
  date: number;
  items: ReceiptItem[];
  subtotal: number;
  tax: number;
  tip: number;
  currency: string;
  paidBy: string; // The person who paid the bill
  isPayerConfirmed?: boolean; // New: Tracks if user explicitly set/confirmed the payer
  history?: ReceiptItem[][]; // Stack of previous item states for undo
}

export interface Group {
  id: string;
  name: string;
  members: string[];
  receipts: ReceiptData[];
  preferredCurrency?: string; // e.g. "$", "₹", "€"
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  isQuestion?: boolean;
}

export interface PersonSummary {
  name: string;
  items: Array<{ name: string; sharePrice: number }>;
  subtotal: number;
  taxShare: number;
  tipShare: number;
  total: number;
  paidAmount: number; // Amount this person actually paid
  balance: number; // Final balance: total_share - paidAmount (Positive = owes, Negative = owed)
}

export type AppView = 'GROUPS_LIST' | 'GROUP_DETAIL' | 'RECEIPT_VIEW' | 'SETTLEMENTS_VIEW';
export type Theme = 'light' | 'dark' | 'system';
