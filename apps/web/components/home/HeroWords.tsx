import { cn } from "@krizaka/ui/cn";

import type { Messages } from "@/lib/i18n";

/** One word of the promise, underlined once the lane below has done what it says. */
const LINE =
  "relative inline-block after:absolute after:inset-x-0 after:bottom-[0.02em] after:h-[0.055em] after:origin-left after:scale-x-0 after:bg-accent after:transition-transform after:duration-500 motion-reduce:after:transition-none";

/** The promise of the h1. Each word takes its line when the file on the lane passes that check: no script, the lane's own state. */
export const HeroWords = ({ words }: Readonly<{ words: Messages["home"]["hero"] }>) => (
  <>
    <span
      className={cn(
        LINE,
        "group-has-[[data-gate=scan][data-shows=passed]]/home:after:scale-x-100 group-has-[[data-gate=scan][data-shows=passed]]/home:after:delay-[800ms] starting:after:scale-x-0",
      )}
    >
      {words.checked}
    </span>{" "}
    <span
      className={cn(
        LINE,
        "group-has-[[data-gate=seal][data-shows=passed]]/home:after:scale-x-100 group-has-[[data-gate=seal][data-shows=passed]]/home:after:delay-[1100ms] starting:after:scale-x-0",
      )}
    >
      {words.sealed}
    </span>{" "}
    <span
      className={cn(
        LINE,
        "whitespace-nowrap text-accent group-has-[.kz-lane-to[data-reached]]/home:after:scale-x-100 group-has-[.kz-lane-to[data-reached]]/home:after:delay-[1500ms] starting:after:scale-x-0",
      )}
    >
      {words.kept}
    </span>
  </>
);
