import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
} from "lucide-react";

import { formatCurrency } from "@/lib/formatters";

interface StatsCardsProps {
  totalFunded: number | null;
  totalSpent: number | null;
  totalTransactions: number | null;
}

export default function StatsCards({
  totalFunded,
  totalSpent,
  totalTransactions,
}: StatsCardsProps) {
  const stats = [
    {
      title: "Total Funded",
      value:
        totalFunded === null
          ? "—"
          : formatCurrency(totalFunded),
      icon: ArrowDownLeft,
      color: "text-emerald-600",
      background: "bg-emerald-50",
    },
    {
      title: "Total Spent",
      value:
        totalSpent === null
          ? "—"
          : formatCurrency(totalSpent),
      icon: ArrowUpRight,
      color: "text-orange-600",
      background: "bg-orange-50",
    },
    {
      title: "Total Transactions",
      value:
        totalTransactions === null
          ? "—"
          : totalTransactions.toLocaleString("en-NG"),
      icon: ArrowLeftRight,
      color: "text-blue-600",
      background: "bg-blue-50",
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {stats.map(
        ({
          title,
          value,
          icon: Icon,
          color,
          background,
        }) => (
          <div
            key={title}
            className="flex items-center gap-4 rounded-2xl border border-gray-100 bg-white p-5"
          >
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${background} ${color}`}
            >
              <Icon size={24} />
            </div>

            <div className="min-w-0">
              <p className="text-xs font-medium text-gray-500">
                {title}
              </p>

              <h3 className="mt-1 break-words text-lg font-bold text-gray-900">
                {value}
              </h3>
            </div>
          </div>
        )
      )}
    </div>
  );
}