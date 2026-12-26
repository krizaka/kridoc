import {
  RECORDING_LAYOUTS,
  RECORDING_THEMES,
  RECORDINGS,
  type Take,
  type TakeFiles,
  takeName,
} from "../../lib/home/recordings.ts";
import type { Locale } from "../../lib/i18n.ts";

const LOCALES: readonly Locale[] = ["fr", "en"];

/** Every take of the home: each recording, in each shape, theme and language. */
export const TAKES: readonly Take[] = RECORDINGS.flatMap((name) =>
  RECORDING_LAYOUTS.flatMap((layout) =>
    RECORDING_THEMES.flatMap((theme) => LOCALES.map((locale) => ({ name, layout, theme, locale }))),
  ),
);

/** The take of a name, when only one is shot (`HOME_FILMS_TAKE`); a name the home does not have is refused. */
export function onlyTake(named: string | undefined): string | null {
  if (!named) return null;
  if (!TAKES.some((take) => takeName(take) === named))
    throw new Error(`HOME_FILMS_TAKE names no take of the home: ${TAKES.map(takeName).join(", ")}`);
  return named;
}

/** The names of the three files of a take, as the home asks the CDN for them. */
export function filesOf(take: Take): TakeFiles {
  const name = takeName(take);
  return { poster: `${name}-poster.jpg`, webm: `${name}.webm`, mp4: `${name}.mp4` };
}
