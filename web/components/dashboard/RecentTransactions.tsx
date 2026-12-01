import Link from "next/link";
import {
  ArrowRight,
  Smartphone,
  Wifi,
  Zap,
  Tv,
  Wallet,
  GraduationCap,
  ReceiptText,
} from "lucide-react";

import type {
  Transaction,
  TransactionType,
  TransactionStatus,
} from "@/types/dashboard";

import {
  formatCurrency,
  formatDate,
} from "@/lib/formatters";

interface RecentTransactionsProps {
  transactions: Transaction[];
  unavailable?: boolean;
}

const transactionIcons = {
  airtime: Smartphone,
  data: Wifi,
  electricity: Zap,
  "cable-tv": Tv,
  "wallet-funding": Wallet,
  "exam-pin": GraduationCap,
};

const statusStyles: Record<TransactionStatus, string> = {
  successful: "bg-emerald-50 text-emerald-700",
  pending: "bg-amber-50 text-amber-700",
  failed: "bg-red-50 text-red-700",
  reversed: "bg-blue-50 text-blue-700",
};

export default function RecentTransactions({
  transactions,
  unavailable = false,
}: RecentTransactionsProps) {
  return (
    <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 border-b border-gray-100 p-5 sm:p-6">
        <div>
          <h2 className="text-lg font-bold text-gray-900">
            Recent Transactions
          </h2>

          <p className="mt-1 text-xs text-gray-500">
            Your latest payment activities
          </p>
        </div>

        <Link
          href="/dashboard/transactions"
          className="flex shrink-0 items-center gap-2 text-sm font-semibold text-emerald-700 hover:underline"
        >
          View all
          <ArrowRight size={16} />
        </Link>
      </div>

      {unavailable ? (
        <div className="px-6 py-14 text-center">
          <p className="text-sm text-gray-500">
            Transaction history is currently unavailable.
          </p>
        </div>
      ) : transactions.length === 0 ? (
        /* Empty State */
        <div className="flex flex-col items-center px-6 py-14 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50">
            <ReceiptText
              size={30}
              className="text-emerald-600"
            />
          </div>

          <h3 className="mt-5 text-base font-semibold text-gray-900">
            No transactions yet
          </h3>

          <p className="mt-2 max-w-sm text-sm leading-relaxed text-gray-500">
            Your transactions will appear here when
            you fund your wallet or purchase a service.
          </p>

          <Link
            href="/dashboard/wallet"
            className="mt-5 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            Fund Wallet
          </Link>
        </div>
      ) : (
        /* Transaction List */
        <div className="divide-y divide-gray-100">
          {transactions.slice(0, 5).map((transaction) => {
            const Icon =
              transactionIcons[
                transaction.type as TransactionType
              ] || ReceiptText;

            const isCredit =
              transaction.direction === "credit";

            return (
              <div
                key={transaction.id}
                className="flex items-center gap-3 px-4 py-4 sm:gap-4 sm:px-6"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <Icon size={21} />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-gray-800">
                    {transaction.description}
                  </p>

                  <p className="mt-1 text-xs text-gray-500">
                    {formatDate(transaction.createdAt)}
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  <p
                    className={`text-sm font-bold ${
                      isCredit
                        ? "text-emerald-700"
                        : "text-gray-900"
                    }`}
                  >
                    {isCredit ? "+" : "-"}
                    {formatCurrency(
                      Math.abs(transaction.amount)
                    )}
                  </p>

                  <span
                    className={`mt-1 inline-block rounded-full px-2 py-1 text-[10px] font-medium capitalize ${
                      statusStyles[transaction.status] ||
                      "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {transaction.status}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}