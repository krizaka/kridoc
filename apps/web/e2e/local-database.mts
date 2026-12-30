/** This machine, in every way an address says it. */
const HERE: ReadonlySet<string> = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * The PostgreSQL of the journeys and of the recorder, or a refusal: their set-up drops and makes a database, then leaves an administrator
 * whose password is in this repository. `host` in the query is refused too: the driver would follow it, whatever the address shows.
 */
export function localDatabase(named: string | undefined): URL {
  if (!named) throw new Error("DATABASE_URL is not set: the journeys never skip");
  if (!URL.canParse(named)) throw new Error("DATABASE_URL is not an address");
  const url = new URL(named);
  if (!HERE.has(url.hostname) || url.searchParams.has("host"))
    throw new Error("DATABASE_URL is not on this machine: the set-up drops and makes a database, name a local one");
  return url;
}
