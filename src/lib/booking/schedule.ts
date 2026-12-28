import type { ExceptionType, Prisma, PrismaClient } from "@prisma/client";
import prisma from "@/lib/db";
import {
  dateStrToDbDate,
  getDayOfWeekForDateStr,
  parseTimeToMinutes,
} from "@/lib/time";
import type { ScheduleUnavailableReason } from "./errors";

export interface TimeInterval {
  startMin: number;
  endMin: number;
}

export interface WorkingHoursInput {
  isWorking: boolean;
  startTime: string;
  endTime: string;
  breakStart: string | null;
  breakEnd: string | null;
}

export interface ScheduleExceptionInput {
  type: ExceptionType;
  startTime: string | null;
  endTime: string | null;
  reason: string | null;
}

export interface DayScheduleResult {
  available: boolean;
  reasonCode: ScheduleUnavailableReason | null;
  reasonText: string | null;
  workingWindows: TimeInterval[];
}

type DbClient = PrismaClient | Prisma.TransactionClient;

const DEFAULT_REASON_TEXT: Record<ScheduleUnavailableReason, string> = {
  DAY_OFF: "У мастера выходной в этот день",
  VACATION: "Мастер находится в отпуске",
  SICK_LEAVE: "Мастер на больничном",
  WEEKLY_DAY_OFF: "У мастера плановый выходной по графику",
};

/**
 * Вычитает набор заблокированных интервалов из набора рабочих окон.
 */
export function subtractIntervals(
  windows: TimeInterval[],
  blocked: TimeInterval[]
): TimeInterval[] {
  const validBlocked = blocked
    .filter((b) => b.endMin > b.startMin)
    .sort((a, b) => a.startMin - b.startMin);

  let result = windows
    .filter((w) => w.endMin > w.startMin)
    .sort((a, b) => a.startMin - b.startMin);

  for (const block of validBlocked) {
    const next: TimeInterval[] = [];
    for (const win of result) {
      if (block.endMin <= win.startMin || block.startMin >= win.endMin) {
        next.push(win);
        continue;
      }
      if (block.startMin > win.startMin) {
        next.push({ startMin: win.startMin, endMin: block.startMin });
      }
      if (block.endMin < win.endMin) {
        next.push({ startMin: block.endMin, endMin: win.endMin });
      }
    }
    result = next;
  }

  return result;
}

/**
 * Чистый расчёт рабочего окна барбера на конкретную дату (в Asia/Tashkent).
 * Приоритет: VACATION / SICK_LEAVE / DAY_OFF > CUSTOM_HOURS > регулярный график.
 */
export function computeDaySchedule(
  workingHours: WorkingHoursInput | null,
  exceptions: ScheduleExceptionInput[]
): DayScheduleResult {
  const blockingPriority: ExceptionType[] = [
    "VACATION",
    "SICK_LEAVE",
    "DAY_OFF",
  ];

  for (const blockType of blockingPriority) {
    const hit = exceptions.find((ex) => ex.type === blockType);
    if (hit) {
      const code = blockType as ScheduleUnavailableReason;
      return {
        available: false,
        reasonCode: code,
        reasonText: hit.reason?.trim() || DEFAULT_REASON_TEXT[code],
        workingWindows: [],
      };
    }
  }

  const customHours = exceptions.find(
    (ex) => ex.type === "CUSTOM_HOURS" && ex.startTime && ex.endTime
  );

  let baseWindows: TimeInterval[] = [];
  const breaks: TimeInterval[] = [];

  if (customHours && customHours.startTime && customHours.endTime) {
    const startMin = parseTimeToMinutes(customHours.startTime);
    const endMin = parseTimeToMinutes(customHours.endTime);
    if (endMin <= startMin) {
      return {
        available: false,
        reasonCode: "DAY_OFF",
        reasonText: customHours.reason?.trim() || DEFAULT_REASON_TEXT.DAY_OFF,
        workingWindows: [],
      };
    }
    baseWindows = [{ startMin, endMin }];
  } else {
    if (!workingHours || !workingHours.isWorking) {
      return {
        available: false,
        reasonCode: "WEEKLY_DAY_OFF",
        reasonText: DEFAULT_REASON_TEXT.WEEKLY_DAY_OFF,
        workingWindows: [],
      };
    }

    const startMin = parseTimeToMinutes(workingHours.startTime);
    const endMin = parseTimeToMinutes(workingHours.endTime);
    if (endMin <= startMin) {
      return {
        available: false,
        reasonCode: "WEEKLY_DAY_OFF",
        reasonText: DEFAULT_REASON_TEXT.WEEKLY_DAY_OFF,
        workingWindows: [],
      };
    }
    baseWindows = [{ startMin, endMin }];

    if (workingHours.breakStart && workingHours.breakEnd) {
      const bStart = parseTimeToMinutes(workingHours.breakStart);
      const bEnd = parseTimeToMinutes(workingHours.breakEnd);
      if (bEnd > bStart) {
        breaks.push({ startMin: bStart, endMin: bEnd });
      }
    }
  }

  for (const ex of exceptions) {
    if (ex.type === "EXTRA_BREAK" && ex.startTime && ex.endTime) {
      const bStart = parseTimeToMinutes(ex.startTime);
      const bEnd = parseTimeToMinutes(ex.endTime);
      if (bEnd > bStart) {
        breaks.push({ startMin: bStart, endMin: bEnd });
      }
    }
  }

  const workingWindows = subtractIntervals(baseWindows, breaks);
  if (workingWindows.length === 0) {
    return {
      available: false,
      reasonCode: "DAY_OFF",
      reasonText: DEFAULT_REASON_TEXT.DAY_OFF,
      workingWindows: [],
    };
  }

  return {
    available: true,
    reasonCode: null,
    reasonText: null,
    workingWindows,
  };
}

export async function getBarberDaySchedule(
  barberId: string,
  dateStr: string,
  db: DbClient = prisma
): Promise<DayScheduleResult> {
  const dayOfWeek = getDayOfWeekForDateStr(dateStr);
  const dbDate = dateStrToDbDate(dateStr);

  const [workingHours, exceptions] = await Promise.all([
    db.workingHours.findUnique({
      where: {
        barberId_dayOfWeek: {
          barberId,
          dayOfWeek,
        },
      },
      select: {
        isWorking: true,
        startTime: true,
        endTime: true,
        breakStart: true,
        breakEnd: true,
      },
    }),
    db.scheduleException.findMany({
      where: {
        barberId,
        dateFrom: { lte: dbDate },
        dateTo: { gte: dbDate },
      },
      select: {
        type: true,
        startTime: true,
        endTime: true,
        reason: true,
      },
    }),
  ]);

  return computeDaySchedule(workingHours, exceptions);
}
