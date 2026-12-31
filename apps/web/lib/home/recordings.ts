import type { Locale } from "@/lib/i18n";

import manifest from "./recordings.json";

/** The recordings of the app, in order: the recorder's (e2e/film/). The home shows none since krizaka-internal#8650. */
export const RECORDINGS = ["arrive", "due"] as const;
/** The two shapes each was recorded in: the app's wide screen, and its phone screen. */
export const RECORDING_LAYOUTS = ["wide", "phone"] as const;
export const RECORDING_THEMES = ["light", "dark"] as const;

export type RecordingName = (typeof RECORDINGS)[number];
export type RecordingLayout = (typeof RECORDING_LAYOUTS)[number];
export type RecordingTheme = (typeof RECORDING_THEMES)[number];

export interface Take {
  name: RecordingName;
  layout: RecordingLayout;
  theme: RecordingTheme;
  locale: Locale;
}

/** The name of a take's files, without their ends. */
export const takeName = ({ name, layout, theme, locale }: Take): string =>
  `kridoc-web-${name}-${layout}-${theme}-${locale}`;

/** The addresses of a take: its still, and its film in two formats. */
export interface TakeFiles {
  poster: string;
  webm: string;
  mp4: string;
}

const MEDIA_CDN = "https://krizaka-assets.b-cdn.net";
/** The files are never in this repository: their names and hashes are, in the shape of krizaka.com's own manifest of the CDN. */
const FOLDER = "products/kridoc/home/";
const HASHES = new Map(Object.entries(manifest.files));

/** The address of a file of the home's folder: its content's hash is in its name, so what an address shows never changes. */
function addressOf(name: string, extension: string): string {
  const hash = HASHES.get(`${FOLDER}${name}.${extension}`);
  if (!hash) throw new Error(`${name}.${extension} is not in recordings.json`);
  return `${MEDIA_CDN}/${manifest.root}/kridoc/home/${name}.${hash}.${extension}`;
}

/** Where the files of a take are. */
export function recordingOf(chosen: Take): TakeFiles {
  const take = takeName(chosen);
  return { poster: addressOf(`${take}-poster`, "jpg"), webm: addressOf(take, "webm"), mp4: addressOf(take, "mp4") };
}
