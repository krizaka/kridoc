import { ProductLogo } from "@krizaka/ui";
import { languagesFor } from "@krizaka/ui/language-switch/server";
import {
  NavBarActions,
  NavBarBrand,
  NavBarItems,
  NavBarLanguage,
  NavBarLink,
  NavBarMobile,
  NavBarMobileLink,
  NavBarMobilePreferences,
  NavBarRoot,
} from "@krizaka/ui/nav-bar";
import { ThemeToggle } from "@krizaka/ui/theme";

import { anchorHref } from "@/lib/home/anchors";
import { type Locale, LOCALES, type Messages } from "@/lib/i18n";

/** The bar: the mark, the page's section, the theme and the language. No way in: sign-up and sign-in are closed. */
export function HomeBar({ locale, t }: Readonly<{ locale: Locale; t: Messages["home"] }>) {
  const language = { label: t.language, current: locale, languages: languagesFor(`/${locale}`, LOCALES) };
  return (
    <div className="sticky top-3 z-40 px-3">
      <NavBarRoot label={t.navLabel} compactAfter={false} className="max-w-[calc(var(--kz-page-max)+2.5rem)]">
        <NavBarBrand href={`/${locale}`} aria-label={t.bar.home} className="min-h-11">
          <ProductLogo id="kridoc" size={24} animated={false} />
          {t.title}
        </NavBarBrand>
        <NavBarItems>
          <NavBarLink href={anchorHref("limits")} className="min-h-11">
            {t.bar.limits}
          </NavBarLink>
        </NavBarItems>
        <NavBarActions>
          <ThemeToggle label={t.theme} variant="ghost" className="size-11" />
          <NavBarLanguage {...language} className="[&>button]:h-11 [&>button]:font-sans [&>button]:uppercase" />
          <NavBarMobile openLabel={t.bar.openMenu} closeLabel={t.bar.closeMenu}>
            <NavBarMobileLink href={anchorHref("limits")}>{t.bar.limits}</NavBarMobileLink>
            <NavBarMobilePreferences label={t.bar.preferences}>
              <NavBarLanguage {...language} />
            </NavBarMobilePreferences>
          </NavBarMobile>
        </NavBarActions>
      </NavBarRoot>
    </div>
  );
}
