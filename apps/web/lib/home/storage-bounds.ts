import { STORAGE_SETTING, storageSettings } from "@/lib/storage/storage-settings";

/** A numeric rule of the storage settings as the home shows it: what it is until an administrator says otherwise, and its bounds. */
export interface StorageBounds {
  default: number;
  min: number;
  max: number;
}

/** A numeric storage setting, read from the registry: the home never types a number the server enforces. */
function boundsOf(key: (typeof STORAGE_SETTING)["retentionDays" | "maxMb"]): StorageBounds {
  const { default: value, min, max } = storageSettings.defOf(key);
  if (typeof value !== "number" || min === undefined || max === undefined)
    throw new TypeError(`${key} is a number with bounds`);
  return { default: value, min, max };
}

/** How long a document is kept, in days. */
export const retentionBounds = (): StorageBounds => boundsOf(STORAGE_SETTING.retentionDays);

/** The largest file accepted, in megabytes. */
export const fileSizeBounds = (): StorageBounds => boundsOf(STORAGE_SETTING.maxMb);
