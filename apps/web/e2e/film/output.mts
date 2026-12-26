import { existsSync, realpathSync } from "node:fs";
import { join, relative, sep } from "node:path";

/* Where the films may be written and the tools the recorder needs: read by its configuration, before anything starts. */

const isInside = (folder: string, parent: string): boolean => {
  const path = relative(parent, folder);
  return path === "" || (path !== ".." && !path.startsWith(`..${sep}`));
};

/** The folder the films go to, its links followed: it must exist, outside the repository (a film is never committed). */
export function filmsFolder(named: string | undefined, repository: string): string {
  if (!named) throw new Error("HOME_FILMS_DIR is not set: name an existing folder, outside the repository");
  if (!existsSync(named)) throw new Error("the folder named by HOME_FILMS_DIR does not exist");
  const folder = realpathSync(named);
  if (isInside(folder, realpathSync(repository)))
    throw new Error("HOME_FILMS_DIR is inside the repository: a film is never committed, name a folder outside it");
  return folder;
}

const dayIn = (timeZone: string, now: Date): string => new Intl.DateTimeFormat("en-CA", { timeZone }).format(now);

/** Why a take cannot be shot now, or null: the Documents screen writes the UTC day, and a film must show the day in Montréal. */
export function dayApart(now: Date): string | null {
  const [app, here] = [dayIn("UTC", now), dayIn("America/Toronto", now)];
  return app === here
    ? null
    : `the app writes ${app} while it is ${here} in Montréal: shoot from midnight to 19:00, Montréal time`;
}

// Fixed lists, never a PATH lookup: the install locations of Linux, Docker Desktop and Homebrew.
const BIN_FOLDERS = ["/usr/bin", "/usr/local/bin", "/opt/homebrew/bin"] as const;
const binary = (name: string): string | undefined =>
  BIN_FOLDERS.map((folder) => join(folder, name)).find((path) => existsSync(path));

export interface Tools {
  database?: string;
  docker?: string;
  ffmpeg?: string;
  ffprobe?: string;
}

const NEEDS: Record<keyof Tools, string> = {
  database: "a throwaway PostgreSQL, named by DATABASE_URL",
  docker: "Docker, for the malware scanner",
  ffmpeg: "ffmpeg, to make the films",
  ffprobe: "ffprobe, to check the films",
};

/** What this machine has of what the recorder needs. */
export const toolsHere = (): Tools => ({
  database: process.env.DATABASE_URL,
  docker: binary("docker"),
  ffmpeg: binary("ffmpeg"),
  ffprobe: binary("ffprobe"),
});

/** What is missing, each in words. */
export const missingTools = (tools: Tools): string[] =>
  (Object.keys(NEEDS) as (keyof Tools)[]).filter((tool) => !tools[tool]).map((tool) => NEEDS[tool]);
