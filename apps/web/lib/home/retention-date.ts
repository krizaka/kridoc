import { addHours } from "@krizaka/time";

const HOURS_PER_DAY = 24;
const ISO_DAY_LENGTH = 10;

/** The bounds a retention is held to, in days. */
export interface RetentionBounds {
  min: number;
  max: number;
}

/** The day of an instant, as the Documents screen writes it (`2026-12-22`). */
export const dayOf = (instant: string): string => instant.slice(0, ISO_DAY_LENGTH);

/**
 * The day from which a document is erased: its instant plus the retention in days of 24 hours, as `sweepStorage` cuts
 * (lib/storage/retention-sweep.ts removes what is older than now minus the retention). A run later that same day already erases it.
 */
export const erasedFrom = (createdAt: string, retentionDays: number): string =>
  dayOf(addHours(createdAt, retentionDays * HOURS_PER_DAY).toISOString());

/** The whole number of days a person typed, or null when it is not one or is outside the bounds. */
export function retentionOf(typed: string, { min, max }: RetentionBounds): number | null {
  const text = typed.trim();
  if (!/^\d+$/.test(text)) return null;
  const days = Number(text);
  return days >= min && days <= max ? days : null;
}
