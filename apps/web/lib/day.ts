import { type DateInput, localDay } from "@krizaka/intl";

/** Where the company and its readers are: an evening there keeps its day, although the UTC day has already changed. */
const READERS_ZONE = "America/Toronto";

/** The day of an instant as every screen writes it (`2026-12-22`): the day in Montréal, never the UTC day. */
export const dayOf = (instant: DateInput): string => localDay(instant, READERS_ZONE);
