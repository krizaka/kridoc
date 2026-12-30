const NO_BREAK_SPACE = "\u00a0";

/**
 * The app's catalogues write a straight apostrophe and a plain space before : ; ? !; the home sets the typographic apostrophe
 * and the no-break space (only French has a space there). No word changes.
 */
export const typeset = (sentence: string): string =>
  sentence.replaceAll("'", "’").replaceAll(/ ([:;?!])/g, `${NO_BREAK_SPACE}$1`);
