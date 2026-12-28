import { describe, expect, it } from "vitest";
import {
  tashkentDateTimeToUtc,
  utcToTashkentDateStr,
  utcToTashkentTimeStr,
} from "@/lib/time";
import { computeDaySchedule } from "@/lib/booking/schedule";
import {
  generateSlotsFromSchedule,
  MIN_BOOKING_LEAD_MIN,
} from "@/lib/booking/slots";

const REGULAR_DAY = {
  isWorking: true,
  startTime: "10:00",
  endTime: "22:00",
  breakStart: "14:00",
  breakEnd: "15:00",
};

describe("Time utilities (Asia/Tashkent <-> UTC)", () => {
  it("correctly converts Tashkent midnight crossing to UTC and back", () => {
    const utc = tashkentDateTimeToUtc("2026-12-30", "01:30");
    expect(utc.toISOString()).toBe("2026-12-29T20:30:00.000Z");
    expect(utcToTashkentDateStr(utc)).toBe("2026-12-30");
    expect(utcToTashkentTimeStr(utc)).toBe("01:30");
  });

  it("handles midday conversion cleanly", () => {
    const utc = tashkentDateTimeToUtc("2026-12-30", "16:30");
    expect(utc.toISOString()).toBe("2026-12-30T11:30:00.000Z");
  });
});

describe("Schedule & Slot Generator", () => {
  it("respects lunch break 14:00-15:00 and boundary joints for 60m service", () => {
    const schedule = computeDaySchedule(REGULAR_DAY, []);
    expect(schedule.available).toBe(true);

    const now = tashkentDateTimeToUtc("2026-12-30", "08:00");
    const slots = generateSlotsFromSchedule({
      dateStr: "2026-12-30",
      durationMin: 60,
      schedule,
      busyIntervals: [{ startMin: 10 * 60, endMin: 11 * 60 }], // 10:00-11:00 busy
      now,
    });

    const times = slots.map((s) => s.time);

    // 10:00 busy, 10:30 overlaps busy, 11:00 back-to-back allowed
    expect(times).not.toContain("10:00");
    expect(times).not.toContain("10:30");
    expect(times).toContain("11:00");

    // 13:00 fits before lunch (13:00-14:00); 13:30, 14:00, 14:30 overlap lunch; 15:00 allowed
    expect(times).toContain("13:00");
    expect(times).not.toContain("13:30");
    expect(times).not.toContain("14:00");
    expect(times).not.toContain("14:30");
    expect(times).toContain("15:00");

    // Last 60m slot at 21:00 fits 22:00; 21:30 does not
    expect(times).toContain("21:00");
    expect(times).not.toContain("21:30");
  });

  it("blocks DAY_OFF, VACATION, and SICK_LEAVE exceptions", () => {
    for (const type of ["DAY_OFF", "VACATION", "SICK_LEAVE"] as const) {
      const res = computeDaySchedule(REGULAR_DAY, [
        { type, startTime: null, endTime: null, reason: `Причина ${type}` },
      ]);
      expect(res.available).toBe(false);
      expect(res.reasonCode).toBe(type);
      expect(res.workingWindows).toEqual([]);
    }
  });

  it("allows CUSTOM_HOURS to override a regular weekly day off", () => {
    const dayOff = { ...REGULAR_DAY, isWorking: false };
    const schedule = computeDaySchedule(dayOff, [
      {
        type: "CUSTOM_HOURS",
        startTime: "12:00",
        endTime: "16:00",
        reason: "Дополнительная смена",
      },
    ]);

    expect(schedule.available).toBe(true);
    const now = tashkentDateTimeToUtc("2026-12-30", "08:00");
    const slots = generateSlotsFromSchedule({
      dateStr: "2026-12-30",
      durationMin: 60,
      schedule,
      busyIntervals: [],
      now,
    });
    expect(slots.map((s) => s.time)).toEqual([
      "12:00",
      "12:30",
      "13:00",
      "13:30",
      "14:00",
      "14:30",
      "15:00",
    ]);
  });

  it("subtracts EXTRA_BREAK inside regular working window", () => {
    const schedule = computeDaySchedule(REGULAR_DAY, [
      {
        type: "EXTRA_BREAK",
        startTime: "16:30",
        endTime: "17:30",
        reason: "Съёмка портфолио",
      },
    ]);

    const now = tashkentDateTimeToUtc("2026-12-30", "08:00");
    const slots = generateSlotsFromSchedule({
      dateStr: "2026-12-30",
      durationMin: 60,
      schedule,
      busyIntervals: [],
      now,
    });
    const times = slots.map((s) => s.time);

    expect(times).toContain("15:30");
    expect(times).not.toContain("16:00"); // 16:00-17:00 overlaps 16:30-17:30
    expect(times).not.toContain("16:30");
    expect(times).not.toContain("17:00");
    expect(times).toContain("17:30");
  });

  it("excludes past times and slots closer than MIN_BOOKING_LEAD_MIN", () => {
    expect(MIN_BOOKING_LEAD_MIN).toBe(30);
    const schedule = computeDaySchedule(REGULAR_DAY, []);
    const now = tashkentDateTimeToUtc("2026-12-30", "12:10");

    const slots = generateSlotsFromSchedule({
      dateStr: "2026-12-30",
      durationMin: 60,
      schedule,
      busyIntervals: [],
      now,
    });
    const times = slots.map((s) => s.time);

    // 12:10 + 30m = 12:40 -> 12:00 and 12:30 excluded, 13:00 included
    expect(times).not.toContain("12:00");
    expect(times).not.toContain("12:30");
    expect(times).toContain("13:00");
  });
});
