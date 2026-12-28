export const TASHKENT_TIMEZONE = "Asia/Tashkent";
export const TASHKENT_OFFSET_MINUTES = 300;
export const TASHKENT_OFFSET_MS = TASHKENT_OFFSET_MINUTES * 60 * 1000;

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

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function isValidDateStr(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const check = new Date(Date.UTC(y, m - 1, d));
  return (
    check.getUTCFullYear() === y &&
    check.getUTCMonth() === m - 1 &&
    check.getUTCDate() === d
  );
}

export function isValidTimeStr(value: string): boolean {
  if (!/^\d{2}:\d{2}$/.test(value)) return false;
  const [hh, mm] = value.split(":").map(Number);
  return hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59;
}

export function parseTimeToMinutes(hhmm: string): number {
  const [hh, mm] = hhmm.split(":").map(Number);
  return hh * 60 + mm;
}

export function formatMinutesToTime(totalMin: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, Math.round(totalMin)));
  const hh = Math.floor(clamped / 60);
  const mm = clamped % 60;
  return `${pad2(hh)}:${pad2(mm)}`;
}

/**
 * Преобразует локальные дату и время в Asia/Tashkent (UTC+5) в UTC Date.
 */
export function tashkentDateTimeToUtc(dateStr: string, hhmm: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  const [hh, mm] = hhmm.split(":").map(Number);
  return new Date(Date.UTC(y, m - 1, d, hh, mm) - TASHKENT_OFFSET_MS);
}

/**
 * Возвращает локальную дату YYYY-MM-DD в Asia/Tashkent для UTC Date.
 */
export function utcToTashkentDateStr(date: Date): string {
  const shifted = new Date(date.getTime() + TASHKENT_OFFSET_MS);
  return `${shifted.getUTCFullYear()}-${pad2(shifted.getUTCMonth() + 1)}-${pad2(
    shifted.getUTCDate()
  )}`;
}

/**
 * Возвращает локальное время HH:mm в Asia/Tashkent для UTC Date.
 */
export function utcToTashkentTimeStr(date: Date): string {
  const shifted = new Date(date.getTime() + TASHKENT_OFFSET_MS);
  return `${pad2(shifted.getUTCHours())}:${pad2(shifted.getUTCMinutes())}`;
}

export function getTashkentTodayStr(now: Date = new Date()): string {
  return utcToTashkentDateStr(now);
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(
    date.getUTCDate()
  )}`;
}

export function getDayOfWeekForDateStr(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).getUTCDay();
}

export function getTashkentDayBoundsUtc(dateStr: string): {
  startUtc: Date;
  endUtc: Date;
} {
  const startUtc = tashkentDateTimeToUtc(dateStr, "00:00");
  const endUtc = new Date(startUtc.getTime() + 24 * 60 * 60 * 1000);
  return { startUtc, endUtc };
}

export function dateStrToDbDate(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00.000Z`);
}

export function dbDateToDateStr(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(
    date.getUTCDate()
  )}`;
}

export function formatDateRuShort(dateStr: string): string {
  if (!isValidDateStr(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return `${date.getUTCDate()} ${MONTHS_SHORT_RU[date.getUTCMonth()] ?? ""}`;
}

export function formatDateRuLong(dateStr: string): string {
  if (!isValidDateStr(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const day = date.getUTCDate();
  const month = MONTHS_GENITIVE_RU[date.getUTCMonth()] ?? "";
  const weekday = (WEEKDAYS_SHORT_RU[date.getUTCDay()] ?? "").toLowerCase();
  return `${day} ${month}, ${weekday}`;
}

export function formatSlotLabel(
  dateStr: string,
  time: string,
  todayStr: string = getTashkentTodayStr()
): string {
  if (dateStr === todayStr) {
    return `Сегодня, ${time}`;
  }
  const tomorrowStr = addDaysToDateStr(todayStr, 1);
  if (dateStr === tomorrowStr) {
    return `Завтра, ${time}`;
  }
  return `${formatDateRuShort(dateStr)}, ${time}`;
}
