import { EventUrgency, EventUrgencyLevel } from '../types';

/**
 * Centralized thresholds for honest, data-driven event urgency calculation.
 * Adjust these constants to tune urgency badge sensitivity across the platform.
 */
export const URGENCY_THRESHOLDS = {
  almostGoneSeats: 5,
  almostGoneRatio: 0.1,
  sellingFastRatio: 0.7,
  sellingFastBooked24h: 10,
  fillingUpRatio: 0.4,
  startsSoonMaxDays: 7,
  minBooked24hDisplay: 3,
} as const;

export function computeEventUrgency(params: {
  seatsLeft: number;
  confirmedTickets: number;
  bookedLast24h: number;
}): EventUrgency {
  const seatsLeft = Math.max(0, params.seatsLeft);
  const confirmed = Math.max(0, params.confirmedTickets);
  const bookedLast24h = Math.max(0, params.bookedLast24h);
  const capacity = seatsLeft + confirmed;
  const soldPercent =
    capacity > 0 ? Math.round((confirmed / capacity) * 100) : 0;
  const soldRatio = capacity > 0 ? confirmed / capacity : 0;
  const remainingRatio = capacity > 0 ? seatsLeft / capacity : 1;

  let level: EventUrgencyLevel = 'none';
  let label: string | null = null;

  if (seatsLeft === 0) {
    level = 'sold_out';
    label = 'Sold out';
  } else if (
    seatsLeft <= URGENCY_THRESHOLDS.almostGoneSeats ||
    (capacity > 0 && remainingRatio <= URGENCY_THRESHOLDS.almostGoneRatio)
  ) {
    level = 'almost_gone';
    label = `Only ${seatsLeft} left!`;
  } else if (
    soldRatio >= URGENCY_THRESHOLDS.sellingFastRatio ||
    bookedLast24h >= URGENCY_THRESHOLDS.sellingFastBooked24h
  ) {
    level = 'selling_fast';
    label = 'Selling fast';
  } else if (soldRatio >= URGENCY_THRESHOLDS.fillingUpRatio) {
    level = 'filling_up';
    label = 'Filling up';
  }

  return {
    level,
    label,
    seatsLeft,
    soldPercent,
    bookedLast24h,
  };
}

export function computeStartsInLabel(
  dateTimeIso: string,
  now: Date
): string | null {
  const eventDate = new Date(dateTimeIso);
  const eventMs = eventDate.getTime();
  const nowMs = now.getTime();

  if (Number.isNaN(eventMs) || eventMs <= nowMs) {
    return null;
  }

  const eventUtcDay = Date.UTC(
    eventDate.getUTCFullYear(),
    eventDate.getUTCMonth(),
    eventDate.getUTCDate()
  );
  const nowUtcDay = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );
  const diffDays = Math.round((eventUtcDay - nowUtcDay) / (24 * 60 * 60 * 1000));

  if (diffDays < 0 || diffDays > URGENCY_THRESHOLDS.startsSoonMaxDays) {
    return null;
  }
  if (diffDays === 0) return 'Starts today';
  if (diffDays === 1) return 'Starts tomorrow';
  return `Starts in ${diffDays} days`;
}
