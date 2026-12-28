import type { BarberItem } from "@/lib/mock-data";

const TIMEZONE = "Asia/Tashkent";
const OPEN_MIN = 10 * 60;
const CLOSE_MIN = 22 * 60;
const LUNCH_START_MIN = 14 * 60;
const LUNCH_END_MIN = 15 * 60;
const SLOT_STEP_MIN = 30;
const LEAD_TIME_MIN = 30;

const WEEKDAYS_SHORT_RU = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];
const MONTHS_SHORT_RU = [
  "янв",
  "фев",
  "мар",
  "апр",
  "май",
  "июн",
  "июл",
  "авг",
  "сен",
  "окт",
  "ноя",
  "дек",
];
const MONTHS_GENITIVE_RU = [
  "января",
  "февраля",
  "марта",
  "апреля",
  "мая",
  "июня",
  "июля",
  "августа",
  "сентября",
  "октября",
  "ноября",
  "декабря",
];

export interface DemoDateOption {
  date: string;
  weekdayShort: string;
  dayNum: string;
  monthShort: string;
  fullLabel: string;
  isToday: boolean;
  isTomorrow: boolean;
  isDayOff: boolean;
}

export interface DemoSlotItem {
  time: string;
  endTime: string;
  available: boolean;
}

export interface DemoDaySlotsResult {
  isDayOff: boolean;
  reason?: string;
  slots: DemoSlotItem[];
}

function formatMinutes(totalMin: number): string {
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function parseDateUtcNoon(dateStr: string): Date {
  return new Date(`${dateStr}T12:00:00Z`);
}

function addDaysToDateStr(dateStr: string, days: number): string {
  const date = parseDateUtcNoon(dateStr);
  date.setUTCDate(date.getUTCDate() + days);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function getTashkentTodayStr(): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(new Date());
}

export function getTashkentNowMinutes(): number {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = formatter.formatToParts(new Date());
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "12");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return hour * 60 + minute;
}

export function formatDateRuLong(dateStr: string): string {
  const parsed = parseDateUtcNoon(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  const day = parsed.getUTCDate();
  const month = MONTHS_GENITIVE_RU[parsed.getUTCMonth()] ?? "";
  const weekday = (WEEKDAYS_SHORT_RU[parsed.getUTCDay()] ?? "").toLowerCase();
  return `${day} ${month}, ${weekday}`;
}

export function getUpcomingDemoDates(
  barber?: BarberItem | null,
  daysCount = 14
): DemoDateOption[] {
  const todayStr = getTashkentTodayStr();
  const options: DemoDateOption[] = [];

  for (let i = 0; i < daysCount; i += 1) {
    const dateStr = addDaysToDateStr(todayStr, i);
    const parsed = parseDateUtcNoon(dateStr);
    const dayOfWeek = parsed.getUTCDay();
    const dayNum = String(parsed.getUTCDate()).padStart(2, "0");
    const weekdayShort = WEEKDAYS_SHORT_RU[dayOfWeek] ?? "";
    const monthShort = MONTHS_SHORT_RU[parsed.getUTCMonth()] ?? "";

    options.push({
      date: dateStr,
      weekdayShort,
      dayNum,
      monthShort,
      fullLabel: formatDateRuLong(dateStr),
      isToday: i === 0,
      isTomorrow: i === 1,
      isDayOff: barber ? dayOfWeek === barber.weeklyDayOff : false,
    });
  }

  return options;
}

export function getDemoSlotsForDate(
  barber: BarberItem,
  dateStr: string,
  durationMin = 60
): DemoDaySlotsResult {
  const parsed = parseDateUtcNoon(dateStr);
  if (Number.isNaN(parsed.getTime())) {
    return {
      isDayOff: true,
      reason: "Выбрана некорректная дата",
      slots: [],
    };
  }

  const dayOfWeek = parsed.getUTCDay();
  if (dayOfWeek === barber.weeklyDayOff) {
    return {
      isDayOff: true,
      reason: "У мастера плановый выходной в этот день",
      slots: [],
    };
  }

  const todayStr = getTashkentTodayStr();
  const nowMinutes = dateStr === todayStr ? getTashkentNowMinutes() : -1;
  const slots: DemoSlotItem[] = [];

  for (
    let startMin = OPEN_MIN;
    startMin + durationMin <= CLOSE_MIN;
    startMin += SLOT_STEP_MIN
  ) {
    const endMin = startMin + durationMin;

    // Пересечение с обеденным перерывом 14:00–15:00
    const overlapsLunch = startMin < LUNCH_END_MIN && endMin > LUNCH_START_MIN;
    if (overlapsLunch) continue;

    // Прошедшие слоты на сегодня не показываем
    if (dateStr === todayStr && startMin < nowMinutes + LEAD_TIME_MIN) {
      continue;
    }

    const time = formatMinutes(startMin);
    const endTime = formatMinutes(endMin);
    const hash = hashString(`${barber.id}:${dateStr}:${time}`);
    const available = hash % 4 !== 0;

    slots.push({ time, endTime, available });
  }

  return {
    isDayOff: false,
    slots,
  };
}

export function generateDemoBookingRef(): {
  code: string;
  publicToken: string;
} {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = new Uint8Array(16);

  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  const numCode = 1000 + ((bytes[0] * 256 + bytes[1]) % 9000);
  let tokenBody = "";
  for (let i = 0; i < 16; i += 1) {
    tokenBody += alphabet[bytes[i] % alphabet.length];
  }

  return {
    code: `NA-${numCode}`,
    publicToken: `demo_${tokenBody}`,
  };
}
