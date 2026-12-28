"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  CalendarDays,
  Clock,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareQuote,
  Scissors,
  Users,
  X,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/admin", label: "Обзор", icon: LayoutDashboard, exact: true },
  { href: "/admin/analytics", label: "Аналитика", icon: BarChart3 },
  { href: "/admin/bookings", label: "Записи", icon: CalendarDays },
  { href: "/admin/barbers", label: "Мастера", icon: Users },
  { href: "/admin/services", label: "Услуги и цены", icon: Scissors },
  { href: "/admin/schedule", label: "Расписание", icon: Clock },
  { href: "/admin/reviews", label: "Отзывы", icon: MessageSquareQuote },
];

interface AdminShellProps {
  userName: string;
  userEmail: string;
  children: React.ReactNode;
}

export function AdminShell({ userName, userEmail, children }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between p-5">
      <div>
        <div className="flex items-center justify-between pb-6">
          <Link href="/admin" className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center border border-[#C8A26A]/50 font-editorial text-lg text-[#C8A26A]">
              N
            </span>
            <div className="leading-none">
              <p className="text-xs font-semibold tracking-[0.24em] text-[#F4F1EA]">
                NOIR ATELIER
              </p>
              <p className="mt-1 font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#C8A26A]">
                Admin Console
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="text-[#9B9BA4] lg:hidden"
            aria-label="Закрыть меню"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="hairline-t space-y-1 pt-5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 border px-3.5 py-2.5 text-xs uppercase tracking-[0.14em] transition-colors ${
                  active
                    ? "border-[#C8A26A]/45 bg-[#C8A26A]/10 text-[#C8A26A]"
                    : "border-transparent text-[#9B9BA4] hover:bg-white/[0.04] hover:text-[#F4F1EA]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.6} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="hairline-t space-y-3 pt-5">
        <div className="px-1">
          <p className="truncate text-sm font-medium text-[#F4F1EA]">
            {userName}
          </p>
          <p className="truncate font-mono-tech text-[11px] text-[#9B9BA4]">
            {userEmail}
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <Link
            href="/"
            className="flex items-center gap-2 border border-white/[0.08] px-3 py-2 text-[11px] uppercase tracking-[0.14em] text-[#9B9BA4] transition-colors hover:border-[#C8A26A]/40 hover:text-[#F4F1EA]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Открыть сайт
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-2 border border-white/[0.08] px-3 py-2 text-left text-[11px] uppercase tracking-[0.14em] text-[#9B9BA4] transition-colors hover:border-red-500/40 hover:text-red-300"
          >
            <LogOut className="h-3.5 w-3.5" />
            Выйти
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#09090B] text-[#F4F1EA]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-white/[0.08] bg-[#111114] lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{navContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 border-r border-white/[0.08] bg-[#111114]">
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-white/[0.08] bg-[#111114]/90 px-4 backdrop-blur-md lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex h-9 w-9 items-center justify-center border border-white/[0.12] text-[#F4F1EA]"
            aria-label="Открыть меню"
          >
            <Menu className="h-4 w-4" />
          </button>
          <span className="font-mono-tech text-[11px] uppercase tracking-[0.18em] text-[#C8A26A]">
            NOIR Admin
          </span>
          <span className="w-9" />
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-5 sm:p-8 lg:p-10">
          {children}
        </main>
      </div>
    </div>
  );
}
