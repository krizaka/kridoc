import { existsSync, readdirSync, readFileSync, realpathSync } from "node:fs";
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

/** The hashes and the library of the films of a folder, as the home reads them: written by a run once the folder holds every film. */
export const manifestOf = (folder: string): string => join(folder, "recordings.json");

/**
 * Why a run may not write in a folder, or null. A manifest speaks of one whole set of films: all of them are shot in an empty folder, and
 * one is shot again only among films of the same library.
 */
export function folderRefusal(folder: string, library: string, onlyOne: boolean): string | null {
  if (readdirSync(folder).length === 0) return null;
  if (!onlyOne) return "HOME_FILMS_DIR is not empty: all the takes are shot in an empty folder";
  if (!existsSync(manifestOf(folder)))
    return "HOME_FILMS_DIR holds no whole set of films: shoot this take in an empty folder, or all of them";
  const { filmedOn }: { filmedOn?: string } = JSON.parse(readFileSync(manifestOf(folder), "utf8"));
  return filmedOn === library
    ? null
    : `the films of HOME_FILMS_DIR were shot on @krizaka/ui ${filmedOn}, the app is on ${library}: shoot all the takes`;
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
