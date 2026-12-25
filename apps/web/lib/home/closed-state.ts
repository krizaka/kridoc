import type { Messages } from "@/lib/i18n";

/** The state of the product in one sentence: the organisation's status word, then what is closed and when it opens. */
export const closedState = ({ status, access }: Pick<Messages["home"], "status" | "access">): string =>
  `${status}. ${access}`;
