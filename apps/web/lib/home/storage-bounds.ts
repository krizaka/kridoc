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

/** Accepted from the products' storage only: a document's type is read from its bytes, and no byte proves these two. */
const NEVER_PROVEN: ReadonlySet<unknown> = new Set(["application/octet-stream", "text/plain"]);

/** The types of file a document may be until an administrator says otherwise. */
export const documentTypes = (): string[] =>
  [storageSettings.defOf(STORAGE_SETTING.allowedTypes).default]
    .flat()
    .filter((type) => !NEVER_PROVEN.has(type))
    .map(String);

/** The largest file accepted, in megabytes. */
export const fileSizeBounds = (): StorageBounds => boundsOf(STORAGE_SETTING.maxMb);
