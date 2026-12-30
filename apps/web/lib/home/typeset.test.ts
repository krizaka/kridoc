import { describe, expect, it } from "vitest";

import { typeset } from "./typeset";

describe("the typography of the app's own sentences", () => {
  it("sets the typographic apostrophe and the French no-break space, and changes no word", () => {
    expect(typeset("Une valeur dépasse ses limites. Rien n'a été modifié.")).toBe(
      "Une valeur dépasse ses limites. Rien n’a été modifié.",
    );
    expect(typeset("Ce fichier a été refusé : un virus y a été trouvé.")).toBe(
      "Ce fichier a été refusé\u00a0: un virus y a été trouvé.",
    );
    expect(typeset("This file was refused: a virus was found in it.")).toBe(
      "This file was refused: a virus was found in it.",
    );
  });
});
