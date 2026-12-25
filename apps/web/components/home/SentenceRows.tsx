/** Whole sentences, one per hairline row. The lists of @krizaka/ui are records with cut titles (krizaka-internal#8012). */
export function SentenceRows({ items }: Readonly<{ items: readonly string[] }>) {
  return (
    <ul className="m-0 list-none p-0">
      {items.map((item) => (
        <li key={item} className="border-t border-border-default py-5 text-body-lg text-pretty text-fg last:border-b">
          <span className="block max-w-[62ch]">{item}</span>
        </li>
      ))}
    </ul>
  );
}
