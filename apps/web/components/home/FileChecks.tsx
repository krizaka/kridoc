import { LockIcon, UnlockIcon } from "@krizaka/icons";
import { type LaneCase, LaneSheet } from "@krizaka/ui/beta/gate-lane";
import { DescriptionList } from "@krizaka/ui/description-list";
import { Mascot, type MascotMood } from "@krizaka/ui/mascots";
import { Page } from "@krizaka/ui/page";
import type { ReactNode } from "react";

import { HOME_ANCHOR } from "@/lib/home/anchors";
import { FILE_CASES, FILE_GATES, type FileCase, type FileGate, type FileStop, stopOf } from "@/lib/home/file-cases";
import { fileSizeBounds } from "@/lib/home/storage-bounds";
import { typeset } from "@/lib/home/typeset";
import { format, type Messages } from "@/lib/i18n";

import { FileLane, type LaneFile } from "./FileLane";

type FileWords = Messages["home"]["file"];

const MOOD: Readonly<Record<LaneCase["outcome"], MascotMood>> = {
  accepted: "success",
  refused: "error",
  pending: "thinking",
};
const BIRD_SIZE = 104;
const END_SIZE = 38;
const TITLE_ID = "remettre";

/** What a check found in a file. */
function foundBy(gate: FileGate, file: FileCase, stop: FileStop | null, words: FileWords): string {
  const { size, kind } = words.cases[file];
  const stopped = stop?.gate === gate;
  if (gate === "scan") {
    if (!stopped) return words.scan.passed;
    return stop.outcome === "pending" ? words.scan.unanswered : words.scan.stopped;
  }
  if (gate === "seal") return words.seal.passed;
  return format(stopped ? words[gate].stopped : words[gate].passed, { size, kind });
}

/** An end of the lane: the file handed over, or where it goes. */
const LaneEnd = ({
  icon,
  title,
  detail,
  entered,
}: Readonly<{ icon: ReactNode; title: string; detail: string; entered?: string }>) => (
  <span className="grid justify-items-start gap-0.5 text-fg">
    <span className="mb-2">{icon}</span>
    <span className="font-display text-body font-bold">{title}</span>
    <span className="text-body-sm text-fg-secondary">{detail}</span>
    {entered && <em className="text-body-sm">{entered}</em>}
  </span>
);

/** One example file as the lane's case: the check that stops it, the app's own sentence, and what each check found on the way. */
function laneFile(file: FileCase, { home, documents }: Messages): LaneFile {
  const words = home.file;
  const { tab, name, kind, size, outcome: sequel } = words.cases[file];
  const stop = stopOf(file);
  const outcome = stop?.outcome ?? "accepted";
  const met = FILE_GATES.slice(0, stop ? FILE_GATES.indexOf(stop.gate) + 1 : undefined);
  return {
    id: file,
    label: tab,
    ...(stop ? { gate: stop.gate } : {}),
    outcome,
    title: words.outcomes[outcome],
    text: stop ? format(words.quoted, { sentence: typeset(documents.errors[stop.error]), outcome: sequel }) : sequel,
    aside: <Mascot bird="falcon" tone="own" mood={MOOD[outcome]} size={BIRD_SIZE} />,
    journal: (
      <DescriptionList
        layout="inline"
        items={met.map((gate) => ({ id: gate, term: words.gates[gate], details: foundBy(gate, file, stop, words) }))}
      />
    ),
    card: <LaneEnd icon={<LaneSheet />} title={name} detail={`${kind} · ${size}`} />,
    destination: (
      <LaneEnd
        icon={stop ? <UnlockIcon size={END_SIZE} /> : <LockIcon size={END_SIZE} />}
        title={words.destination.title}
        detail={words.destination.detail}
        entered={stop ? undefined : words.destination.entered}
      />
    ),
  };
}

/** What Kridoc does with a file: five invented ones, the checks each one meets, and the sentence the app answers. */
export function FileChecks({ t }: Readonly<{ t: Messages }>) {
  const words = t.home.file;
  const { min, max } = fileSizeBounds();
  const [first, ...others] = FILE_CASES;
  return (
    <section id={HOME_ANCHOR.file} aria-labelledby={TITLE_ID} className="scroll-mt-24 pt-8 pb-4">
      <Page>
        <h2 id={TITLE_ID} className="sr-only">
          {words.label}
        </h2>
        <FileLane
          label={words.label}
          prompt={words.prompt}
          caption={words.caption}
          gates={FILE_GATES.map((id) => ({ id, label: words.gates[id], hint: format(words.hints[id], { min, max }) }))}
          files={[laneFile(first, t), ...others.map((file) => laneFile(file, t))]}
          labels={{ play: words.play, pause: words.pause }}
        />
        <p className="mt-4 text-body-sm text-pretty text-fg-secondary">{words.note}</p>
      </Page>
    </section>
  );
}
