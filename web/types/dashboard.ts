export interface User {
  id?: string;
  _id?: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  phoneNumber?: string;
  isEmailVerified?: boolean;
  isPinSet?: boolean;
  referralCode?: string;
}

export interface Wallet {
  balance: number;
  totalFunded: number;
  totalSpent: number;
}

export type TransactionStatus =
  | "successful"
  | "pending"
  | "failed"
  | "reversed";

export type TransactionType =
  | "airtime"
  | "data"
  | "electricity"
  | "cable-tv"
  | "wallet-funding"
  | "exam-pin";

export interface Transaction {
  id: string;
  reference: string;
  description: string;
  type: TransactionType;
  amount: number;
  direction: "credit" | "debit";
  status: TransactionStatus;
  createdAt: string;
}