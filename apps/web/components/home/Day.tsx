/** A day on one line: a browser may break it at its hyphens. */
export const Day = ({ children }: Readonly<{ children: string }>) => (
  <span className="whitespace-nowrap">{children}</span>
);
