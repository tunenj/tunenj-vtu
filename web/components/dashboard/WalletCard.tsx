"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Wallet,
  Eye,
  EyeOff,
  Plus,
  ArrowUpRight,
} from "lucide-react";

import { formatCurrency } from "@/lib/formatters";

interface WalletCardProps {
  balance: number | null;
  onFundWallet?: () => void;
}

export default function WalletCard({
  balance,
  onFundWallet,
}: WalletCardProps) {
  const [showBalance, setShowBalance] = useState(true);

  const fundButtonClass =
    "inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50";

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#047857] to-[#064e3b] p-6 text-white sm:p-8">

      {/* Decorative Elements */}
      <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full border-[35px] border-white/5" />

      <div className="pointer-events-none absolute -bottom-32 right-20 h-64 w-64 rounded-full bg-white/5" />

      <div className="relative z-10">

        {/* Wallet Heading */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <p className="text-sm font-medium text-emerald-100">
              Available Balance
            </p>

            <button
              type="button"
              onClick={() => setShowBalance((prev) => !prev)}
              aria-label={
                showBalance ? "Hide balance" : "Show balance"
              }
              className="text-emerald-100 transition hover:text-white"
            >
              {showBalance ? (
                <Eye size={19} />
              ) : (
                <EyeOff size={19} />
              )}
            </button>
          </div>

          <div className="rounded-xl bg-white/10 p-3">
            <Wallet size={26} />
          </div>
        </div>

        {/* Wallet Balance */}
        <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
          {!showBalance
            ? "₦ ••••••••"
            : balance === null
              ? "₦ —"
              : formatCurrency(balance)}
        </h2>

        <p className="mt-2 text-xs text-emerald-100/70">
          {balance === null
            ? "Wallet balance unavailable"
            : "Your available wallet balance"}
        </p>

        {/* Wallet Actions */}
        <div className="mt-8 flex flex-wrap gap-3">

          {onFundWallet ? (
            <button
              type="button"
              onClick={onFundWallet}
              className={fundButtonClass}
            >
              <Plus size={18} />
              Fund Wallet
            </button>
          ) : (
            <Link
              href="/dashboard/wallet"
              className={fundButtonClass}
            >
              <Plus size={18} />
              Fund Wallet
            </Link>
          )}

          <Link
            href="/dashboard/transactions"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
          >
            Transactions
            <ArrowUpRight size={17} />
          </Link>

        </div>
      </div>
    </div>
  );
}