import { ACCESS, type Access, accessRefusal, type Door, doorOpen, parseAccess } from "@krizaka/auth";

export { ACCESS, ACCESS_CLOSED, DOOR } from "@krizaka/auth";

/** Where the access is read: the environment itself, or the parsed one. */
type Source = Readonly<Record<string, unknown>>;

/** Who may use this deployment (`APP_ACCESS`, krizaka-internal#8029): an absent or misspelt value is `closed`. Read at each request, never baked. */
export function accessNow(source: Source = process.env): Access {
  const asked = source.APP_ACCESS;
  return parseAccess(typeof asked === "string" ? asked : undefined);
}

/** Nobody uses the product here, administrators included: the public pages alone. */
export const productClosed = (source?: Source): boolean => accessNow(source) === ACCESS.closed;

/** A way in that this deployment keeps shut. */
export class AccessClosedError extends Error {
  constructor() {
    super(accessRefusal().body.code);
    this.name = "AccessClosedError";
  }
}

/**
 * The second lock (the first is the proxy's): each way in refuses by itself, before it reads a session, a token or a body.
 * @throws AccessClosedError
 */
export function assertAccess(door: Door, source?: Source): void {
  if (!doorOpen(accessNow(source), door)) throw new AccessClosedError();
}

/** What a shut door answers, 403 `ACCESS_CLOSED`, or null for any other error: every mapping of refusals asks it first. */
export function closedAnswer(error: unknown): Response | null {
  if (!(error instanceof AccessClosedError)) return null;
  const { status, headers, body } = accessRefusal();
  return Response.json(body, { status, headers });
}
