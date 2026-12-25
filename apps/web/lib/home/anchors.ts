/** The sections of the home that a link leads to, in both languages: the bar, the footer and the skip link read them here. */
export const HOME_ANCHOR = { content: "contenu", limits: "limites", closing: "contact" } as const;

export const anchorHref = (anchor: keyof typeof HOME_ANCHOR) => `#${HOME_ANCHOR[anchor]}` as const;
