export interface SentenceRowsProps {
  items: readonly string[];
  /** A sequence: each row says its number. */
  ordered?: boolean;
}

/** Whole sentences, one per hairline row. The lists of @krizaka/ui are records with cut titles, and none is numbered (krizaka-internal#8012). */
export function SentenceRows({ items, ordered = false }: Readonly<SentenceRowsProps>) {
  const Rows = ordered ? "ol" : "ul";
  return (
    <Rows className="m-0 list-none p-0">
      {items.map((item, index) => (
        <li key={item} className="flex border-t border-border-default py-5 text-pretty last:border-b">
          {ordered ? (
            <span aria-hidden className="w-7 shrink-0 text-body-md text-fg-secondary tabular-nums">
              {index + 1}
            </span>
          ) : null}
          <span className="text-body-md">{item}</span>
        </li>
      ))}
    </Rows>
  );
}
