import { InvalidError } from '../../../shared/domain/errors';
import type { WeeklySlot } from './project';

/**
 * Plans the weekly interview dates for a project: the first slot strictly after
 * `from`, then every week. Local wall-clock time is preserved across daylight
 * saving changes (10:00 in Paris stays 10:00 in winter and summer).
 * Pure function — no framework, no I/O.
 */
export function planSessions(slot: WeeklySlot, from: Date, count: number): Date[] {
  assertValidSlot(slot);
  if (!Number.isInteger(count) || count < 0) {
    throw new InvalidError(`Invalid session count ${count}`);
  }
  const [hour, minute] = slot.time.split(':').map(Number);
  const local = toLocalParts(from, slot.timezone);
  // Day offset from the local date of `from` to the next requested weekday.
  let offset = (slot.weekday - local.weekday + 7) % 7;
  let first = zonedToUtc(local.year, local.month, local.day + offset, hour, minute, slot.timezone);
  if (first.getTime() <= from.getTime()) {
    offset += 7;
    first = zonedToUtc(local.year, local.month, local.day + offset, hour, minute, slot.timezone);
  }
  return Array.from({ length: count }, (_, i) =>
    zonedToUtc(local.year, local.month, local.day + offset + 7 * i, hour, minute, slot.timezone),
  );
}

export function assertValidSlot(slot: WeeklySlot): void {
  if (!Number.isInteger(slot.weekday) || slot.weekday < 1 || slot.weekday > 7) {
    throw new InvalidError(`Invalid weekday ${slot.weekday} (expected 1..7)`);
  }
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(slot.time)) {
    throw new InvalidError(`Invalid time ${slot.time} (expected HH:MM)`);
  }
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: slot.timezone });
  } catch {
    throw new InvalidError(`Unknown timezone ${slot.timezone}`);
  }
}

interface LocalParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  weekday: number;
}

function toLocalParts(date: Date, timeZone: string): LocalParts {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      weekday: 'short',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    weekday: weekdays.indexOf(parts.weekday) + 1,
  };
}

/** Converts a local wall-clock time in `timeZone` to a UTC instant (day may overflow the month). */
function zonedToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
): Date {
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  // Offset of the zone at the guessed instant, then refine once (handles DST boundaries).
  let utc = guess - offsetMs(new Date(guess), timeZone);
  utc = guess - offsetMs(new Date(utc), timeZone);
  return new Date(utc);
}

function offsetMs(date: Date, timeZone: string): number {
  const p = toLocalParts(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  return asUtc - Math.floor(date.getTime() / 60000) * 60000;
}
