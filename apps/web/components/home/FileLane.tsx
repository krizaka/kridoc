"use client";

import { GateLane, type GateLaneLabels, type LaneCase, type LaneGate } from "@krizaka/ui/beta/gate-lane";
import { type ReactNode, useState } from "react";

/** One example file: how it goes through the checks, and what stands at both ends of the lane. */
export interface LaneFile extends LaneCase {
  card: ReactNode;
  destination: ReactNode;
}

export interface FileLaneProps {
  label: string;
  prompt: string;
  caption: string;
  gates: readonly LaneGate[];
  files: readonly [LaneFile, ...LaneFile[]];
  labels: GateLaneLabels;
}

/** The library's lane, with the card of the file that is on it. It plays its cases once in view, then waits for the reader. */
export function FileLane({ files, ...lane }: Readonly<FileLaneProps>) {
  // @ephemeral: an example looked at on a public home, not a view of the page someone links to
  const [open, setOpen] = useState(files[0].id);
  const shown = files.find(({ id }) => id === open) ?? files[0];
  return (
    <GateLane
      {...lane}
      look="card"
      cases={files}
      start={shown.card}
      destination={shown.destination}
      autoplay
      onCaseChange={setOpen}
    />
  );
}
