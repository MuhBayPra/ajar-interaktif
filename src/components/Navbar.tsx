"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BookOpen, LayoutDashboard, LogOut, Plus, ShieldCheck } from "lucide-react";
import { useState } from "react";

interface NavbarProps {
  appName?: string;
  user: {
    name: string;
    email: string;
    role: "ADMIN" | "TEACHER";
  };
}

export function Navbar({ appName = "AjarInteraktif", user }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  const navLinkClass = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
      active
        ? "bg-[#F0FDFA] text-[#0F766E]"
        : "text-[#57534E] hover:bg-[#F3F1EB] hover:text-[#1C1917]"
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-[#E7E5E0] bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6 min-w-0">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-[#1C1917] shrink-0"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F766E] text-white">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-base font-bold tracking-tight">{appName}</span>
          </Link>

          <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-1">
            <Link href="/dashboard" className={navLinkClass(pathname === "/dashboard")}>
              <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
              Dashboard
            </Link>
            <Link href="/studio/new" className={navLinkClass(pathname === "/studio/new")}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Buat Media
            </Link>
            {user.role === "ADMIN" && (
              <Link
                href="/dashboard/admin"
                className={navLinkClass(pathname.startsWith("/dashboard/admin"))}
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Admin
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div className="hidden sm:block text-right">
            <div className="text-sm font-semibold text-[#1C1917] leading-tight">
              {user.name}
            </div>
            <div className="text-xs text-[#78716C] leading-tight">
              {user.role === "ADMIN" ? "Administrator" : "Guru"}
            </div>
          </div>

          <Link
            href="/studio/new"
            className="md:hidden inline-flex items-center gap-1 rounded-lg bg-[#0F766E] px-2.5 py-2 text-xs font-semibold text-white hover:bg-[#115E59]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Buat
          </Link>

          {user.role === "ADMIN" && (
            <Link
              href="/dashboard/admin"
              aria-label="Pengaturan Admin"
              className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E7E5E0] text-[#57534E] hover:bg-[#F3F1EB]"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E5E0] bg-white px-3 py-2 text-sm font-medium text-[#57534E] hover:bg-[#F3F1EB] hover:text-[#1C1917] disabled:opacity-60"
            title="Keluar dari akun"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </div>
    </header>
  );
}
