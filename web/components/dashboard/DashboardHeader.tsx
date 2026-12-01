"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu,
  ChevronDown,
} from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import { dashboardNavigation } from "@/constants/dashboard";

interface DashboardHeaderProps {
  onMenuClick: () => void;
}

export default function DashboardHeader({
  onMenuClick,
}: DashboardHeaderProps) {
  const { user } = useAuth();
  const pathname = usePathname();

  const currentPage = dashboardNavigation
    .flatMap((section) => section.links)
    .find((link) => link.href === pathname);

  const initials = `${user?.firstName?.[0] || ""}${
    user?.lastName?.[0] || ""
  }`.toUpperCase();

  return (
    <header className="sticky top-0 z-30 flex h-20 items-center justify-between gap-4 border-b border-gray-200 bg-white px-4 sm:px-8">
      {/* Page Title */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open navigation"
          className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 lg:hidden"
        >
          <Menu size={24} />
        </button>

        <div>
          <h2 className="text-lg font-bold text-gray-900 sm:text-xl">
            {currentPage?.name || "Dashboard"}
          </h2>

          <p className="hidden text-xs text-gray-500 sm:block">
            Manage your Tunenj account
          </p>
        </div>
      </div>

      {/* User Profile */}
      <Link
        href="/dashboard/settings"
        className="flex items-center gap-3"
      >
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-700">
          {initials || "U"}
        </div>

        <div className="hidden sm:block">
          <p className="text-sm font-semibold text-gray-800">
            {user?.firstName} {user?.lastName}
          </p>

          <p className="text-xs text-gray-500">
            Customer
          </p>
        </div>

        <ChevronDown
          size={16}
          className="hidden text-gray-500 sm:block"
        />
      </Link>
    </header>
  );
}