import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  Clock,
  MessageSquareQuote,
  Scissors,
  Users,
} from "lucide-react";
import { AdminAnalyticsDashboard } from "@/components/admin/AdminAnalyticsDashboard";

export const dynamic = "force-dynamic";

const QUICK_LINKS = [
  { href: "/admin/bookings", label: "Записи", desc: "Таблица, календарь, перенос", icon: CalendarDays },
  { href: "/admin/barbers", label: "Мастера", desc: "Профили, ЛК, портфолио", icon: Users },
  { href: "/admin/services", label: "Услуги", desc: "Категории и цены UZS", icon: Scissors },
  { href: "/admin/schedule", label: "Расписание", desc: "Смены и исключения", icon: Clock },
  { href: "/admin/reviews", label: "Отзывы", desc: "Модерация и ответы", icon: MessageSquareQuote },
];

export default function AdminOverviewPage() {
  return (
    <div className="space-y-8">
      <div>
        <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
          Панель управления
        </p>
        <h1 className="mt-2 font-editorial text-4xl text-[#F4F1EA] sm:text-5xl">
          Обзор NOIR ATELIER
        </h1>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {QUICK_LINKS.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="group border border-white/[0.08] bg-[#111114] p-4 transition-colors hover:border-[#C8A26A]/50"
            >
              <div className="flex items-center justify-between">
                <Icon className="h-4 w-4 text-[#C8A26A]" strokeWidth={1.6} />
                <ArrowUpRight className="h-3.5 w-3.5 text-[#9B9BA4] transition-colors group-hover:text-[#C8A26A]" />
              </div>
              <p className="mt-3 text-sm font-medium text-[#F4F1EA]">
                {item.label}
              </p>
              <p className="mt-0.5 text-[11px] text-[#9B9BA4]">{item.desc}</p>
            </Link>
          );
        })}
      </div>

      <AdminAnalyticsDashboard />
    </div>
  );
}
