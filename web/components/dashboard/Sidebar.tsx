"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LogOut,
  X,
  ChevronRight,
} from "lucide-react";

import { dashboardNavigation } from "@/constants/dashboard";
import { useAuth } from "@/context/AuthContext";

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function Sidebar({
  isOpen,
  onClose,
}: SidebarProps) {
  const pathname = usePathname();
  const { logout } = useAuth();

  return (
    <>
      {/* Mobile Overlay */}
      {isOpen && (
        <button
          type="button"
          aria-label="Close sidebar"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-dvh w-64 flex-col bg-[#092d20] text-white transition-transform duration-300 lg:translate-x-0 ${
          isOpen
            ? "translate-x-0"
            : "-translate-x-full invisible lg:visible"
        }`}
      >
        {/* Logo Section */}
        <div className="flex h-20 shrink-0 items-center justify-between border-b border-white/10 px-6">
          <Link
            href="/dashboard"
            onClick={onClose}
            className="flex items-center"
          >
            <Image
              src="/images/logo2.png"
              alt="Tunenj Logo"
              width={160}
              height={60}
              priority
              className="h-14 w-auto object-contain"
            />
          </Link>

          {/* Mobile Close Button */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="rounded-lg p-2 text-white transition hover:bg-white/10 lg:hidden"
          >
            <X size={22} />
          </button>
        </div>

        {/* Navigation Links */}
        <nav
          aria-label="Dashboard navigation"
          className="flex-1 space-y-7 overflow-y-auto px-4 py-6"
        >
          {dashboardNavigation.map((section) => (
            <div key={section.title}>
              {/* Section Heading */}
              <p className="mb-3 px-3 text-[10px] font-semibold tracking-widest text-emerald-100/50">
                {section.title}
              </p>

              <div className="space-y-1">
                {section.links.map(
                  ({ name, href, icon: Icon }) => {
                    const isActive =
                      href === "/dashboard"
                        ? pathname === href
                        : pathname === href ||
                          pathname.startsWith(`${href}/`);

                    return (
                      <Link
                        key={href}
                        href={href}
                        onClick={onClose}
                        aria-current={
                          isActive ? "page" : undefined
                        }
                        className={`group flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-all duration-200 ${
                          isActive
                            ? "bg-emerald-700 text-white"
                            : "text-emerald-100/70 hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        <Icon
                          size={19}
                          strokeWidth={1.8}
                          className="shrink-0"
                        />

                        <span className="flex-1">
                          {name}
                        </span>

                        {isActive && (
                          <ChevronRight size={16} />
                        )}
                      </Link>
                    );
                  }
                )}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom Section */}
        <div className="shrink-0 border-t border-white/10 p-4">
          {/* Logout Button */}
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-red-300 transition-colors hover:bg-red-500/10 hover:text-red-200"
          >
            <LogOut size={19} strokeWidth={1.8} />

            <span>Logout</span>
          </button>

          {/* Copyright */}
          <p className="mt-4 text-center text-[10px] text-emerald-100/40">
            © {new Date().getFullYear()} Tunenj
          </p>
        </div>
      </aside>
    </>
  );
}