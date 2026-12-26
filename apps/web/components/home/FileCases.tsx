import { Section } from "@krizaka/ui/page";
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from "@krizaka/ui/tabs";

import { HOME_ANCHOR } from "@/lib/home/anchors";
import { FILE_CASES, type FileCase, REFUSAL_OF } from "@/lib/home/file-cases";
import { fileSizeBounds } from "@/lib/home/storage-bounds";
import { typeset } from "@/lib/home/typeset";
import { format, type Messages } from "@/lib/i18n";

import { Exchange } from "./Exchange";

/** What Kridoc answers to a file: the page's words when it is kept, else the app's own refusal, quoted. */
function answerTo(file: FileCase, { home, documents }: Messages): string {
  if (file === "clean") return home.file.accepted;
  return format(home.file.quoted, { sentence: typeset(documents.errors[REFUSAL_OF[file]]) });
}

/** One file picked beside what Kridoc does with it. The cases are examples: nothing is sent. Every answer is in the page, drawn or not. */
export function FileCases({ t }: Readonly<{ t: Messages }>) {
  const { cases, title, lead, pick, note, given, answer, then } = t.home.file;
  const { min, max } = fileSizeBounds();
  return (
    <Section id={HOME_ANCHOR.file} title={title} lead={lead}>
      {/* @ephemeral: an example to try, as the retention field above; the page opens on the file that is kept. */}
      <TabsRoot
        orientation={{ base: "vertical", lg: "vertical" }}
        defaultValue={FILE_CASES[0]}
        className="gap-x-[clamp(2rem,5vw,4.5rem)] gap-y-8"
      >
        <TabsList aria-label={pick} className="lg:w-[19rem]">
          {FILE_CASES.map((file) => (
            <TabsTrigger key={file} value={file} description={cases[file].outcome}>
              {cases[file].tab}
            </TabsTrigger>
          ))}
        </TabsList>
        {FILE_CASES.map((file) => (
          <TabsContent key={file} value={file} forceMount className="lg:min-h-[27rem]">
            <Exchange
              labels={{ given, answer, then }}
              given={cases[file].given}
              answer={answerTo(file, t)}
              steps={Object.values(cases[file].steps).map((step) => format(step, { min, max }))}
              ordered={file === "clean"}
            />
          </TabsContent>
        ))}
      </TabsRoot>
      <p className="mt-8 text-body-sm text-fg-secondary">{note}</p>
    </Section>
  );
}
