"use client";

import { CardMedia, CardRoot } from "@krizaka/ui/card";
import { PhoneSwitch, StillLoop } from "@krizaka/ui/pausable-loop";

import { useDrawnTheme } from "@/lib/home/drawn-theme";
import type { RecordingLayout, RecordingTheme, TakeFiles } from "@/lib/home/recordings";

export interface RecordingProps {
  /** The files of each take of this recording, in the page's language. */
  files: Readonly<Record<RecordingLayout, Readonly<Record<RecordingTheme, TakeFiles>>>>;
  /** What the recording shows, for who does not see it. */
  alt: string;
  /** The id of the title that names it. */
  heading: string;
  labels: { pause: string; play: string };
}

/** The box has the film's own shape before anything is loaded, so the page never moves. */
const FRAME: Readonly<Record<RecordingLayout, { card?: string; media: string }>> = {
  wide: { media: "aspect-[960/420]" },
  phone: { card: "mx-auto w-full max-w-[22rem]", media: "aspect-[390/730]" },
};

/** A recording of the app in the reader's theme: its phone screen below 48 rem, its wide one above; a still when less motion is asked. */
export function Recording({ files, alt, heading, labels }: Readonly<RecordingProps>) {
  const theme = useDrawnTheme();
  const drawn = (layout: RecordingLayout) => {
    const { poster, webm, mp4 } = files[layout][theme];
    const { card, media } = FRAME[layout];
    return (
      <CardRoot className={card}>
        <CardMedia aspect="auto" className={media}>
          <StillLoop poster={poster} sources={{ webm, mp4 }} alt={alt} heading={heading} labels={labels} />
        </CardMedia>
      </CardRoot>
    );
  };
  return <PhoneSwitch phone={drawn("phone")}>{drawn("wide")}</PhoneSwitch>;
}
