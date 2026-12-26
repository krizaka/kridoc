import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { type Take, takeName } from "../../lib/home/recordings.ts";
import { manifestOf, toolsHere } from "./output.mts";
import { filesOf, TAKES } from "./takes.mts";

/** The films as the home serves them: two formats without sound, a still, and a sheet of frames for the person who reviews the take. */
const tool = (name: "ffmpeg" | "ffprobe", args: string[]): string => {
  const path = toolsHere()[name];
  if (!path) throw new Error(`${name} is missing`);
  return execFileSync(path, args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
};
const ffmpeg = (...args: string[]) => tool("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args]);

const PICTURE = ["-vf", "fps=30,format=yuv420p", "-an"];
const MP4 = ["-c:v", "libx264", "-preset", "slow", "-crf", "23", "-movflags", "+faststart"];
const WEBM = ["-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "34", "-row-mt", "1"];

/** What goes to the CDN, alone in its folder (the upload sends all it finds there), and what a person reviews. */
export const partsOf = (folder: string) => ({ cdn: join(folder, "cdn"), sheets: join(folder, "sheets") });

/** Writes the three files of a take, and its sheet of frames (one a second). */
export function encode(take: Take, film: { list: string; still: string; seconds: number }, folder: string): void {
  const files = filesOf(take);
  const { cdn, sheets } = partsOf(folder);
  for (const part of [cdn, sheets]) mkdirSync(part, { recursive: true });
  // The manifest speaks of the former films: it is gone until this one is made, checked and counted.
  rmSync(manifestOf(folder), { force: true });
  // `-t`: the last frame is named twice in the list, the film keeps its own length.
  const source = ["-f", "concat", "-safe", "0", "-i", film.list, "-t", film.seconds.toFixed(3)];
  ffmpeg(...source, ...PICTURE, ...MP4, join(cdn, files.mp4));
  ffmpeg(...source, ...PICTURE, ...WEBM, join(cdn, files.webm));
  ffmpeg("-i", film.still, "-frames:v", "1", "-q:v", "2", "-pix_fmt", "yuvj420p", join(cdn, files.poster));
  const tiles = take.layout === "wide" ? "fps=1,scale=960:-1,tile=2x5" : "fps=1,scale=390:-1,tile=5x2";
  ffmpeg("-i", join(cdn, files.mp4), "-vf", tiles, "-frames:v", "1", join(sheets, `${takeName(take)}.png`));
}

interface Probe {
  streams: { codec_type: string; width?: number; height?: number }[];
  format: { size: string; duration?: string };
}

/** What a file is, read from the file itself. */
export function probe(file: string): Probe {
  return JSON.parse(tool("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", file]));
}

/** The first 10 hexadecimal digits of the content's SHA-256: how krizaka.com's upload names a file of the CDN. */
const hashOf = (file: string): string => createHash("sha256").update(readFileSync(file)).digest("hex").slice(0, 10);

/**
 * Writes the `recordings.json` the home needs to show these films, next to them: their hashes and the library they were filmed on. Written
 * after each take, and only once every film is there: a take shot again never leaves the hashes of the former one.
 */
export function writeManifest(folder: string, library: string): void {
  const { cdn } = partsOf(folder);
  const names = TAKES.flatMap((take) => Object.values(filesOf(take))).sort((a, b) => a.localeCompare(b));
  if (!names.every((name) => existsSync(join(cdn, name)))) return;
  const files = Object.fromEntries(names.map((name) => [`products/kridoc/home/${name}`, hashOf(join(cdn, name))]));
  writeFileSync(manifestOf(folder), `${JSON.stringify({ root: "sites", filmedOn: library, files }, null, 2)}\n`);
}
