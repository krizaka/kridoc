import { STORAGE_SETTING, storageSettings } from "@/lib/storage/storage-settings";

import type { RetentionBounds } from "./retention-date";

export interface RetentionSetting extends RetentionBounds {
  /** The days a document is kept until an administrator says otherwise. */
  default: number;
}

/** The retention of the storage settings as the home shows it: its default and its bounds, read from the registry. */
export function retentionSetting(): RetentionSetting {
  const { default: days, min, max } = storageSettings.defOf(STORAGE_SETTING.retentionDays);
  if (typeof days !== "number" || min === undefined || max === undefined)
    throw new TypeError("the retention setting is a number of days with bounds");
  return { default: days, min, max };
}
