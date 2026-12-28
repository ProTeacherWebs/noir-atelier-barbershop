import { AdminAnalyticsDashboard } from "@/components/admin/AdminAnalyticsDashboard";

export const dynamic = "force-dynamic";

export default function AdminAnalyticsPage() {
  return (
    <div className="space-y-8">
      <div>
        <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
          Дашборд аналитики
        </p>
        <h1 className="mt-2 font-editorial text-4xl text-[#F4F1EA]">
          Показатели и загрузка ателье
        </h1>
      </div>

      <AdminAnalyticsDashboard />
    </div>
  );
}
