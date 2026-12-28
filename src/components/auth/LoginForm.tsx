"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Loader2, Lock } from "lucide-react";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = (await response.json()) as {
        error?: string;
        user?: { role: "ADMIN" | "BARBER" };
      };

      if (!response.ok || !data.user) {
        setError(data.error || "Неверный email или пароль");
        return;
      }

      const nextParam = searchParams.get("next");
      const defaultPath = data.user.role === "ADMIN" ? "/admin" : "/barber";
      const target =
        nextParam &&
        nextParam.startsWith("/") &&
        !nextParam.startsWith("//") &&
        ((data.user.role === "ADMIN" && nextParam.startsWith("/admin")) ||
          (data.user.role === "BARBER" && nextParam.startsWith("/barber")))
          ? nextParam
          : defaultPath;

      router.push(target);
      router.refresh();
    } catch {
      setError("Ошибка сети. Попробуйте ещё раз.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full max-w-md border border-white/[0.08] bg-[#111114] p-7 sm:p-10"
    >
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center border border-[#C8A26A]/45 bg-[#C8A26A]/10 text-[#C8A26A]">
          <Lock className="h-4 w-4" />
        </span>
        <div>
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#C8A26A]">
            Закрытый доступ
          </p>
          <h1 className="font-editorial text-3xl text-[#F4F1EA]">
            Вход для команды
          </h1>
        </div>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-[#9B9BA4]">
        Единый вход для администратора (`/admin`) и мастеров (`/barber`)
        NOIR ATELIER.
      </p>

      {error && (
        <div className="mt-5 border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-200">
          {error}
        </div>
      )}

      <div className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="login-email"
            className="mb-1.5 block font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#9B9BA4]"
          >
            Email
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@noiratelier.uz"
            className="w-full border border-white/[0.12] bg-[#09090B] px-4 py-3 text-sm text-[#F4F1EA] placeholder:text-[#9B9BA4]/50 focus:border-[#C8A26A] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="login-password"
            className="mb-1.5 block font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#9B9BA4]"
          >
            Пароль
          </label>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full border border-white/[0.12] bg-[#09090B] py-3 pl-4 pr-11 text-sm text-[#F4F1EA] placeholder:text-[#9B9BA4]/50 focus:border-[#C8A26A] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9B9BA4] transition-colors hover:text-[#F4F1EA]"
              aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="mt-7 inline-flex w-full items-center justify-center gap-2 bg-[#C8A26A] py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#09090B] transition-colors hover:bg-[#F4F1EA] disabled:cursor-not-allowed disabled:opacity-70"
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Входим...
          </>
        ) : (
          <>
            Войти
            <ArrowRight className="h-4 w-4" />
          </>
        )}
      </button>
    </form>
  );
}
