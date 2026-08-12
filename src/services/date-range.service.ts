// src/services/date-range.service.ts
//
// Parses the frontend's `dates` query param into a { from, to } epoch-ms range.
// Two accepted shapes:
//   1. Preset slot:   "6h", "12h", "1d"      -> now-N..now
//   2. Custom range:  "Aug 1, 2026, 9:00 AM - Aug 7, 2026, 6:00 PM"
//      (this matches JS `toLocaleString('en-US', { month:'short', day:'numeric',
//       year:'numeric', hour:'numeric', minute:'2-digit' })` output — adjust the
//       regex below if the frontend formats it differently.)

export interface DateRange {
  from: number; // epoch ms
  to: number; // epoch ms
}

export class InvalidDateRangeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidDateRangeError";
  }
}

const PRESET_PATTERN = /^(\d+)\s*(h|d)$/i;

const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

// "Aug 1, 2026, 9:00 AM"
const HUMAN_DATETIME_PATTERN =
  /^([A-Za-z]{3,9})\s+(\d{1,2}),\s*(\d{4}),\s*(\d{1,2}):(\d{2})\s*(AM|PM)$/i;

// Separator between the two halves of a custom range, e.g. " - "
const RANGE_SEPARATOR = /\s+-\s+/;

function parseHumanDateTime(raw: string): Date {
  const trimmed = raw.trim();
  const match = HUMAN_DATETIME_PATTERN.exec(trimmed);
  if (!match) {
    throw new InvalidDateRangeError(`Unrecognized date format: "${raw}"`);
  }

  const [, monthName, dayStr, yearStr, hourStr, minuteStr, meridiem] = match;
  const monthKey = monthName.slice(0, 3).toLowerCase();
  const month = MONTHS[monthKey];
  if (month === undefined) {
    throw new InvalidDateRangeError(`Unrecognized month: "${monthName}"`);
  }

  let hour = parseInt(hourStr, 10) % 12;
  if (meridiem.toUpperCase() === "PM") hour += 12;

  const date = new Date(
    parseInt(yearStr, 10),
    month,
    parseInt(dayStr, 10),
    hour,
    parseInt(minuteStr, 10),
    0,
    0
  );

  if (Number.isNaN(date.getTime())) {
    throw new InvalidDateRangeError(`Could not construct a valid date from: "${raw}"`);
  }
  return date;
}

function parsePreset(raw: string): DateRange {
  const match = PRESET_PATTERN.exec(raw.trim());
  if (!match) {
    throw new InvalidDateRangeError(`Not a preset range: "${raw}"`);
  }
  const [, amountStr, unit] = match;
  const amount = parseInt(amountStr, 10);
  const unitMs = unit.toLowerCase() === "h" ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000;

  const to = Date.now();
  const from = to - amount * unitMs;
  return { from, to };
}

function parseCustomRange(raw: string): DateRange {
  const parts = raw.split(RANGE_SEPARATOR);
  if (parts.length !== 2) {
    throw new InvalidDateRangeError(`Expected "<start> - <end>" but got: "${raw}"`);
  }
  const [fromRaw, toRaw] = parts;
  const from = parseHumanDateTime(fromRaw).getTime();
  const to = parseHumanDateTime(toRaw).getTime();
  return { from, to };
}

/** Parses the raw `dates` query param string into a concrete { from, to } range. */
export function parseDatesParam(raw: string | undefined): DateRange {
  if (!raw || !raw.trim()) {
    throw new InvalidDateRangeError("Missing required 'dates' query parameter");
  }
  const trimmed = raw.trim();

  const range = PRESET_PATTERN.test(trimmed) ? parsePreset(trimmed) : parseCustomRange(trimmed);

  if (range.from >= range.to) {
    throw new InvalidDateRangeError("Range start must be before range end");
  }
  return range;
}

/** Throws InvalidDateRangeError if the range spans more than maxRangeDays. */
export function assertWithinMaxRange(range: DateRange, maxRangeDays: number): void {
  const maxMs = maxRangeDays * 24 * 60 * 60 * 1000;
  if (range.to - range.from > maxMs) {
    throw new InvalidDateRangeError(`Requested range exceeds the maximum of ${maxRangeDays} day(s)`);
  }
}