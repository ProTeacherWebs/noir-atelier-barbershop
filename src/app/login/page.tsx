import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Вход для команды — NOIR ATELIER",
  description: "Авторизация в панели администратора и личном кабинете барбера.",
};

export default function LoginPage() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#09090B] px-5 py-16">
      <div className="film-grain" aria-hidden="true" />
      <div className="relative z-10 flex w-full max-w-md flex-col items-center gap-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2 self-start font-mono-tech text-[11px] uppercase tracking-[0.16em] text-[#9B9BA4] transition-colors hover:text-[#C8A26A]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Вернуться на сайт
        </Link>

        <Suspense
          fallback={
            <div className="h-[380px] w-full animate-pulse border border-white/[0.08] bg-[#111114]" />
          }
        >
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
