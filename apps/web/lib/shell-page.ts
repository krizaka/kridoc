/**
 * The destinations of the signed-in pages: a closed set, the shell marks the current one. No "use client" here: the server pages
 * read these names, and from a client file they would get a client reference, so no entry would be marked.
 */
export const SHELL_PAGE = {
  documents: "documents",
  account: "account",
  keys: "keys",
  users: "users",
  storage: "storage",
} as const;

export type ShellPage = (typeof SHELL_PAGE)[keyof typeof SHELL_PAGE];
