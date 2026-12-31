import { format } from "@krizaka/i18n";

const DAYS_PER_YEAR = 365;

/** The words of a retention: `{count}` is a number of days, or of years. */
export interface RetentionWords {
  days: string;
  years: string;
}

/** A retention as it is said: in years when it is a whole number of them (more than one), else in days. */
export function retentionInWords(days: number, words: RetentionWords): string {
  const years = days / DAYS_PER_YEAR;
  return Number.isInteger(years) && years > 1
    ? format(words.years, { count: years })
    : format(words.days, { count: days });
}
