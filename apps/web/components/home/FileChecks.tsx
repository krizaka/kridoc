import type { LaneCase } from "@krizaka/ui/beta/gate-lane";
import { DescriptionList } from "@krizaka/ui/description-list";
import { Mascot, type MascotMood } from "@krizaka/ui/mascots";
import { Page } from "@krizaka/ui/page";

import { HOME_ANCHOR } from "@/lib/home/anchors";
import { FILE_CASES, FILE_GATES, type FileCase, type FileGate, type FileStop, stopOf } from "@/lib/home/file-cases";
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

/** Two lines at an end of the lane: the file handed over, or where it goes. */
const LaneEnd = ({ title, detail }: Readonly<{ title: string; detail: string }>) => (
  <span className="grid rounded-md border border-border-strong bg-surface-0 px-3 py-2 text-fg">
    <span className="text-body-sm font-semibold">{title}</span>
    <span className="text-body-sm text-fg-secondary">{detail}</span>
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
    aside: <Mascot bird="falcon" mood={MOOD[outcome]} size={BIRD_SIZE} />,
    journal: (
      <DescriptionList
        layout="inline"
        items={met.map((gate) => ({ id: gate, term: words.gates[gate], details: foundBy(gate, file, stop, words) }))}
      />
    ),
    card: <LaneEnd title={name} detail={`${kind} · ${size}`} />,
  };
}

/** What Kridoc does with a file: five invented ones, the checks each one meets, and the sentence the app answers. */
export function FileChecks({ t }: Readonly<{ t: Messages }>) {
  const words = t.home.file;
  const [first, ...others] = FILE_CASES;
  return (
    <section id={HOME_ANCHOR.file} aria-labelledby={TITLE_ID} className="scroll-mt-24 pt-10 pb-4 lg:pt-14">
      <Page>
        <h2 id={TITLE_ID} className="mb-6 font-display text-title-lg text-fg-title">
          {words.label}
        </h2>
        <FileLane
          label={words.label}
          gates={FILE_GATES.map((id) => ({ id, label: words.gates[id] }))}
          files={[laneFile(first, t), ...others.map((file) => laneFile(file, t))]}
          destination={<LaneEnd {...words.destination} />}
          labels={{ play: words.play, pause: words.pause }}
        />
        <p className="mt-4 text-body-sm text-pretty text-fg-secondary">{words.note}</p>
      </Page>
    </section>
  );
}
