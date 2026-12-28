export type ScheduleUnavailableReason =
  | "DAY_OFF"
  | "VACATION"
  | "SICK_LEAVE"
  | "WEEKLY_DAY_OFF";

export class BookingConflictError extends Error {
  readonly status = 409;
  readonly code = "SLOT_CONFLICT";
  readonly availableSlots: string[];

  constructor(message: string, availableSlots: string[] = []) {
    super(message);
    this.name = "BookingConflictError";
    this.availableSlots = availableSlots;
  }
}

export class ScheduleUnavailableError extends Error {
  readonly status = 409;
  readonly code = "SCHEDULE_UNAVAILABLE";
  readonly reasonCode: ScheduleUnavailableReason | "OUTSIDE_WORKING_HOURS";
  readonly availableSlots: string[];

  constructor(
    message: string,
    reasonCode: ScheduleUnavailableReason | "OUTSIDE_WORKING_HOURS",
    availableSlots: string[] = []
  ) {
    super(message);
    this.name = "ScheduleUnavailableError";
    this.reasonCode = reasonCode;
    this.availableSlots = availableSlots;
  }
}

export class BookingValidationError extends Error {
  readonly status = 400;
  readonly code = "VALIDATION_ERROR";

  constructor(message: string) {
    super(message);
    this.name = "BookingValidationError";
  }
}

export class BookingNotFoundError extends Error {
  readonly status = 404;
  readonly code = "NOT_FOUND";

  constructor(message: string) {
    super(message);
    this.name = "BookingNotFoundError";
  }
}

export class BookingForbiddenError extends Error {
  readonly status = 403;
  readonly code = "FORBIDDEN";

  constructor(message: string) {
    super(message);
    this.name = "BookingForbiddenError";
  }
}

export function isPostgresExclusionViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const record = err as {
    code?: unknown;
    meta?: { code?: unknown; message?: unknown };
    message?: unknown;
  };

  if (record.code === "23P01" || record.meta?.code === "23P01") {
    return true;
  }

  const combined = [
    typeof record.message === "string" ? record.message : "",
    typeof record.meta?.message === "string" ? record.meta.message : "",
  ]
    .join(" ")
    .toLowerCase();

  return (
    combined.includes("23p01") ||
    combined.includes("booking_no_overlap") ||
    combined.includes("exclusion constraint") ||
    combined.includes("conflicting key value violates exclusion")
  );
}
