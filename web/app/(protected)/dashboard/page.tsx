"use client";

import Link from "next/link";
import { ShieldCheck, ArrowRight } from "lucide-react";

import { useAuth } from "@/context/AuthContext";

import WalletCard from "@/components/dashboard/WalletCard";
import StatsCards from "@/components/dashboard/StatsCards";
import QuickServices from "@/components/dashboard/QuickServices";
import RecentTransactions from "@/components/dashboard/RecentTransactions";

import { mockTransactions } from "@/data/mockTransactions";

export default function DashboardPage() {
  const { user } = useAuth();

  // Temporary transaction data
  const transactions = mockTransactions;

  // Only completed transactions affect the mock balance
  const successfulTransactions = transactions.filter(
    (transaction) => transaction.status === "successful"
  );

  // Calculate total wallet funding
  const totalFunded = successfulTransactions
    .filter(
      (transaction) =>
        transaction.type === "wallet-funding" &&
        transaction.direction === "credit"
    )
    .reduce(
      (total, transaction) => total + transaction.amount,
      0
    );

  // Calculate total successful debit transactions
  const totalSpent = successfulTransactions
    .filter(
      (transaction) => transaction.direction === "debit"
    )
    .reduce(
      (total, transaction) => total + transaction.amount,
      0
    );

  // Calculate mock wallet balance
  const balance = totalFunded - totalSpent;

  // Count all transactions
  const totalTransactions = transactions.length;

  return (
    <div className="space-y-7">
      {/* Welcome Section */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
          Welcome back, {user?.firstName || "Customer"} 👋
        </h1>

        <p className="mt-2 text-sm text-gray-500">
          Manage your wallet, purchase airtime, buy data
          and pay your everyday bills.
        </p>
      </div>

      {/* Wallet Balance */}
      <WalletCard balance={balance} />

      {/* Account Statistics */}
      <StatsCards
        totalFunded={totalFunded}
        totalSpent={totalSpent}
        totalTransactions={totalTransactions}
      />

      {/* Transaction PIN Reminder */}
      {user?.isPinSet === false && (
        <div className="flex flex-col gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-100">
            <ShieldCheck
              size={25}
              className="text-amber-700"
            />
          </div>

          <div className="flex-1">
            <h3 className="text-sm font-semibold text-amber-900">
              Secure your transactions
            </h3>

            <p className="mt-1 text-xs leading-relaxed text-amber-700">
              Create a transaction PIN before purchasing
              airtime, data or paying bills.
            </p>
          </div>

          <Link
            href="/dashboard/settings"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-3 text-xs font-semibold text-white transition hover:bg-amber-700"
          >
            Create PIN
            <ArrowRight size={15} />
          </Link>
        </div>
      )}

      {/* Quick Services */}
      <QuickServices />

      {/* Recent Transactions */}
      <RecentTransactions transactions={transactions} />

      {/* Development Notice */}
      <p className="text-center text-xs text-gray-400">
        Preview data — backend integration pending.
      </p>
    </div>
  );
}