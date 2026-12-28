export function formatUzs(amount: number): string {
  const rounded = Math.round(amount);
  const formatted = String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${formatted} UZS`;
}

export function formatDuration(min: number): string {
  if (min < 60) {
    return `${min} мин`;
  }
  const hours = Math.floor(min / 60);
  const rest = min % 60;
  if (rest === 0) {
    return `${hours} ч`;
  }
  return `${hours} ч ${rest} мин`;
}

export interface TashkentClockState {
  timeString: string;
  isOpen: boolean;
  statusLabel: string;
}

export function getTashkentClock(): TashkentClockState {
  const now = new Date();
  const timeFormatter = new Intl.DateTimeFormat("ru-RU", {
    timeZone: "Asia/Tashkent",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const parts = timeFormatter.formatToParts(now);
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? "12");
  const minute = parts.find((part) => part.type === "minute")?.value ?? "00";
  const timeString = `${String(hour).padStart(2, "0")}:${minute}`;
  const isOpen = hour >= 10 && hour < 22;

  return {
    timeString,
    isOpen,
    statusLabel: isOpen ? "Открыто до 22:00" : "Откроемся в 10:00",
  };
}

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 9) {
    return `+998${digits}`;
  }
  if (digits.startsWith("998") && digits.length === 12) {
    return `+${digits}`;
  }
  if (raw.trim().startsWith("+") && digits.length > 0) {
    return `+${digits}`;
  }
  return digits.length > 0 ? `+${digits}` : raw.trim();
}

export function formatReviewDateRu(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: "Asia/Tashkent",
    day: "numeric",
    month: "long",
    year: "numeric",
  })
    .format(d)
    .replace(/\s*г\.$/, "");
}
