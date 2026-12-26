import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

import { type Take, takeName } from "../../lib/home/recordings.ts";
import { toolsHere } from "./output.mts";
import { filesOf } from "./takes.mts";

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

/** Writes the three files of a take in `folder`, and its sheet of frames (one a second) in `folder/sheets`. */
export function encode(take: Take, film: { list: string; still: string; seconds: number }, folder: string): void {
  const files = filesOf(take);
  // `-t`: the last frame is named twice in the list, the film keeps its own length.
  const source = ["-f", "concat", "-safe", "0", "-i", film.list, "-t", film.seconds.toFixed(3)];
  ffmpeg(...source, ...PICTURE, ...MP4, join(folder, files.mp4));
  ffmpeg(...source, ...PICTURE, ...WEBM, join(folder, files.webm));
  ffmpeg("-i", film.still, "-frames:v", "1", "-q:v", "2", "-pix_fmt", "yuvj420p", join(folder, files.poster));
  const sheets = join(folder, "sheets");
  mkdirSync(sheets, { recursive: true });
  const tiles = take.layout === "wide" ? "fps=1,scale=960:-1,tile=2x5" : "fps=1,scale=390:-1,tile=5x2";
  ffmpeg("-i", join(folder, files.mp4), "-vf", tiles, "-frames:v", "1", join(sheets, `${takeName(take)}.png`));
}

interface Probe {
  streams: { codec_type: string; width?: number; height?: number }[];
  format: { size: string; duration?: string };
}

/** What a file is, read from the file itself. */
export function probe(file: string): Probe {
  return JSON.parse(tool("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", file]));
}
