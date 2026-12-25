import { isValidElement, type ReactNode } from "react";

/* For the tests: what a public page carries beyond the words it shows. */

type Component = (props: unknown) => ReactNode;

/** What a component draws, or nothing when it is the browser's: a hook outside a render throws, and its props are its data. */
function drawnBy(component: Component, props: unknown): ReactNode {
  try {
    return component(props);
  } catch {
    return null;
  }
}

/**
 * The data of a built page: what the server hands to the components of the browser is written in the page, drawn or not
 * (krizaka-internal#8010: the footer's words named the code host while no line of the page showed it).
 */
export function dataOf(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(dataOf);
  if (!value || typeof value !== "object") return [];
  if (!isValidElement<Record<string, unknown>>(value)) return Object.values(value).flatMap(dataOf);
  const { type, props } = value;
  const own = Object.entries(props).flatMap(([name, prop]) => (name === "className" ? [] : dataOf(prop)));
  return typeof type === "function" ? [...own, ...dataOf(drawnBy(type as Component, props))] : own;
}

const ADDRESS = /^(?:https?:\/\/|\/)/;
const DOOR = /\/(?:sign-?in|sign-?up|login|register|account|documents|admin)(?:[/?#\\]|$)/;

/**
 * The addresses that lead to a door of the application, in the links of a page and in its data. The data counts: a closed menu is
 * drawn by the browser only, so its links are nowhere else (`\"href\":\"/fr/sign-in\"`). Every quoted address is read, whatever
 * names it. The words are not judged: the home itself says that sign-in is closed.
 */
export const doorsOf = (page: string): string[] => {
  const quoted = [...page.matchAll(/"([^"\s]*)/g)].map(([, text = ""]) => text.replace(/\\$/, ""));
  return [...new Set(quoted.filter((text) => ADDRESS.test(text) && DOOR.test(text)))];
};
