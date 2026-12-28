"use client";

import { useEffect, useState } from "react";
import { getTashkentClock, type TashkentClockState } from "@/lib/format";

export function TashkentStatusCard() {
  const [clock, setClock] = useState<TashkentClockState | null>(null);

  useEffect(() => {
    const update = () => setClock(getTashkentClock());
    update();
    const timer = window.setInterval(update, 30000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="inline-flex items-center gap-3 border border-white/[0.1] bg-[#111114] px-4 py-3">
      <span
        className={`h-2 w-2 rounded-full ${
          clock?.isOpen
            ? "bg-[#C8A26A] shadow-[0_0_10px_rgba(200,162,106,0.9)]"
            : "bg-[#9B9BA4]"
        }`}
      />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono-tech text-xs">
        <span className="text-[#F4F1EA]">
          {clock ? clock.statusLabel : "Ежедневно 10:00 — 22:00"}
        </span>
        <span className="text-[#9B9BA4]">
          Ташкент · {clock ? clock.timeString : "UTC+5"}
        </span>
      </div>
    </div>
  );
}
