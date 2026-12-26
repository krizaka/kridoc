/** The sections of the home that a link leads to, in both languages: the bar, the footer and the skip link read them here. */
export const HOME_ANCHOR = {
  content: "contenu",
  file: "fichier",
  app: "application",
  answers: "reponses",
  limits: "limites",
  closing: "contact",
} as const;

/** The sections the bar and the footer name, in the order of the page; their words are `home.bar.<section>`. */
export const HOME_SECTIONS = [
  "file",
  "app",
  "answers",
  "limits",
] as const satisfies readonly (keyof typeof HOME_ANCHOR)[];

export const anchorHref = (anchor: keyof typeof HOME_ANCHOR) => `#${HOME_ANCHOR[anchor]}` as const;
