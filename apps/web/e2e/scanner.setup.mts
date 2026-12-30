import { startClamd } from "../tests/intake-services.ts";

/** Where the journeys' malware scanner listens: this machine only, for the time of the run. */
export const SCANNER = { host: "127.0.0.1", port: 3311 } as const;

/** Before the journeys: a real ClamAV daemon (Docker), because an upload without a scanner is refused. Returns what stops it. */
export default async function setup(): Promise<() => void> {
  const { stop } = await startClamd("kridoc-e2e-clamd", SCANNER.port);
  return stop;
}
