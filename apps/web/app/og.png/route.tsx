/* The social card of the site (lib/seo.ts OG_IMAGE), drawn once at build: the name, the promise and for whom, and the status, in French
   (the default language) and English. The colours are the dark theme's token values (@krizaka/tokens), never typed here. */
import { values } from "@krizaka/tokens";
import { ImageResponse } from "next/og";

import { brandMarkSource } from "@/lib/brand-mark";
import { getDictionary } from "@/lib/i18n";

export const dynamic = "force-static";

const SIZE = { width: 1200, height: 630 } as const;

export async function GET() {
  const fr = getDictionary("fr").home;
  const en = getDictionary("en").home;
  const c = values.dark;
  const mark = await brandMarkSource();
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "60px 80px",
        gap: 24,
        lineHeight: 1.2,
        background: c.surface0,
        color: c.textPrimary,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 24, fontSize: 64, fontWeight: 700 }}>
        <div
          style={{
            width: 80,
            height: 80,
            backgroundImage: `url(${mark})`,
            backgroundSize: "80px 80px",
            backgroundRepeat: "no-repeat",
          }}
        />
        {fr.title}
      </div>
      {/* Two lines, as the page's h1; no line of the card shrinks, or its words run over the next one. */}
      <div style={{ display: "flex", flexDirection: "column", flexShrink: 0, fontSize: 56, fontWeight: 700 }}>
        <div>{`${fr.hero.checked} ${fr.hero.sealed}`}</div>
        <div>{fr.hero.kept}</div>
      </div>
      <div style={{ flexShrink: 0, fontSize: 32, color: c.textSecondary }}>{fr.hero.lead}</div>
      <div
        style={{ flexShrink: 0, fontSize: 28, color: c.textMuted }}
      >{`${en.hero.checked} ${en.hero.sealed} ${en.hero.kept} ${en.hero.lead}`}</div>
      <div
        style={{
          display: "flex",
          alignSelf: "flex-start",
          flexShrink: 0,
          padding: "8px 20px",
          border: `3px solid ${c.borderStrong}`,
          fontSize: 28,
          color: c.textSecondary,
        }}
      >
        {`${fr.status} · ${en.status}`}
      </div>
    </div>,
    SIZE,
  );
}
