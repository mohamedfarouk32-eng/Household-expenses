/**
 * Salary and Expenses Cycle Utility
 * 
 * Supports customizable salary cycle period starting on any day of the month (e.g. 25, 27, 1, or custom).
 * Default start day is 25:
 *   Runs from day 25 of month M until day 24 of month M+1.
 * If start day is 1:
 *   Runs from day 1 until end of month (calendar month).
 */

export interface SalaryCycleInfo {
  key: string; // Format "YYYY-MM" representing the start month (e.g. "2026-09")
  startDate: Date;
  endDate: Date;
  monthName: string; // e.g. "سبتمبر"
  nextMonthName: string; // e.g. "أكتوبر"
  year: number; // e.g. 2026
  startDay: number; // e.g. 25
  endDay: number; // e.g. 24
  label: string; // e.g. "راتب شهر سبتمبر (25 سبتمبر - 24 أكتوبر)"
  shortLabel: string; // e.g. "راتب سبتمبر"
  chartLabel: string; // e.g. "سبتمبر (25-24)"
  dateRangeText: string; // e.g. "25 سبتمبر - 24 أكتوبر"
}

/**
 * Normalizes start day to a safe integer between 1 and 28 (to ensure compatibility across all months including February).
 */
export function normalizeStartDay(startDay?: number): number {
  if (typeof startDay !== 'number' || isNaN(startDay)) return 25;
  const num = Math.floor(startDay);
  if (num < 1) return 1;
  if (num > 28) return 28;
  return num;
}

/**
 * Returns a Date whose local year/month/day/hour/minute/second match Asia/Riyadh wall-clock time.
 * Ensures monthly resets occur cleanly at midnight Saudi time regardless of server timezone.
 */
export function getRiyadhWallDate(input: Date | string | number = new Date()): Date {
  const d = new Date(input);
  const safe = isNaN(d.getTime()) ? new Date() : d;
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Riyadh',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      hour12: false,
    }).formatToParts(safe);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value || 0);
    const rawHour = get('hour');
    const hour = rawHour === 24 ? 0 : rawHour;
    return new Date(get('year'), get('month') - 1, get('day'), hour, get('minute'), get('second'));
  } catch {
    // Fallback to UTC+3
    const utcMs = safe.getTime() + safe.getTimezoneOffset() * 60000;
    return new Date(utcMs + 3 * 3600000);
  }
}

/**
 * Determines which salary cycle a given date falls into, based on cycle start day.
 */
export function getSalaryCycle(
  inputDate: Date | string | number = new Date(),
  cycleStartDay: number = 25
): SalaryCycleInfo {
  const d = new Date(inputDate);
  const safeDate = isNaN(d.getTime()) ? new Date() : d;
  const startDay = normalizeStartDay(cycleStartDay);

  const year = safeDate.getFullYear();
  const month = safeDate.getMonth(); // 0 to 11
  const day = safeDate.getDate(); // 1 to 31

  let cycleYear = year;
  let cycleMonth = month;

  if (startDay === 1) {
    // Calendar month cycle
    cycleYear = year;
    cycleMonth = month;
    const startDate = new Date(cycleYear, cycleMonth, 1, 0, 0, 0, 0);
    const endDate = new Date(cycleYear, cycleMonth + 1, 0, 23, 59, 59, 999);
    const key = `${cycleYear}-${String(cycleMonth + 1).padStart(2, '0')}`;
    const monthName = startDate.toLocaleDateString('ar-SA', { month: 'long' });
    const lastDayOfMonth = endDate.getDate();

    return {
      key,
      startDate,
      endDate,
      monthName,
      nextMonthName: monthName,
      year: cycleYear,
      startDay: 1,
      endDay: lastDayOfMonth,
      label: `شهر ${monthName} (1 - ${lastDayOfMonth} ${monthName})`,
      shortLabel: `شهر ${monthName}`,
      chartLabel: startDate.toLocaleDateString('ar-SA', { month: 'short' }),
      dateRangeText: `1 - ${lastDayOfMonth} ${monthName}`,
    };
  }

  // Cross-month cycle (e.g. 25th to 24th, 27th to 26th)
  if (day >= startDay) {
    cycleYear = year;
    cycleMonth = month;
  } else {
    const prev = new Date(year, month - 1, 1);
    cycleYear = prev.getFullYear();
    cycleMonth = prev.getMonth();
  }

  const startDate = new Date(cycleYear, cycleMonth, startDay, 0, 0, 0, 0);
  const endDay = startDay - 1;
  const nextMonth = new Date(cycleYear, cycleMonth + 1, 1);
  const endDate = new Date(nextMonth.getFullYear(), nextMonth.getMonth(), endDay, 23, 59, 59, 999);

  const key = `${cycleYear}-${String(cycleMonth + 1).padStart(2, '0')}`;
  const startMonthName = startDate.toLocaleDateString('ar-SA', { month: 'long' });
  const endMonthName = endDate.toLocaleDateString('ar-SA', { month: 'long' });

  const label = `راتب شهر ${startMonthName} (${startDay} ${startMonthName} - ${endDay} ${endMonthName})`;
  const shortLabel = `راتب ${startMonthName}`;
  const chartLabel = `${startDate.toLocaleDateString('ar-SA', { month: 'short' })} (${startDay}-${endDay})`;
  const dateRangeText = `${startDay} ${startMonthName} - ${endDay} ${endMonthName}`;

  return {
    key,
    startDate,
    endDate,
    monthName: startMonthName,
    nextMonthName: endMonthName,
    year: cycleYear,
    startDay,
    endDay,
    label,
    shortLabel,
    chartLabel,
    dateRangeText,
  };
}

/**
 * Checks if a given timestamp falls into a specific salary cycle key (e.g. "2026-09").
 */
export function isDateInSalaryCycle(
  date: Date | string | number,
  targetCycleKey: string,
  cycleStartDay: number = 25
): boolean {
  const cycle = getSalaryCycle(date, cycleStartDay);
  return cycle.key === targetCycleKey;
}

/**
 * Constructs a SalaryCycleInfo given a cycle key formatted as "YYYY-MM".
 */
export function getSalaryCycleFromKey(cycleKey: string, cycleStartDay: number = 25): SalaryCycleInfo {
  const [yearStr, monthStr] = cycleKey.split('-');
  const y = parseInt(yearStr, 10);
  const m = parseInt(monthStr, 10) - 1;
  const startDay = normalizeStartDay(cycleStartDay);
  // Using the cycle start day ensures sampleDate falls exactly into this cycle
  const sampleDate = new Date(y, m, startDay, 12, 0, 0, 0);
  return getSalaryCycle(sampleDate, startDay);
}

/**
 * Returns recent salary cycles (e.g. last 6 cycles for comparisons and selectors).
 */
export function getRecentSalaryCycles(count: number = 6, cycleStartDay: number = 25): SalaryCycleInfo[] {
  const startDay = normalizeStartDay(cycleStartDay);
  const current = getSalaryCycle(new Date(), startDay);
  const cycles: SalaryCycleInfo[] = [];

  for (let i = 0; i < count; i++) {
    const d = new Date(current.year, current.startDate.getMonth() - i, startDay, 12, 0, 0, 0);
    cycles.push(getSalaryCycle(d, startDay));
  }

  return cycles;
}
