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

import { anchorHref, HOME_SECTIONS } from "@/lib/home/anchors";
import { type Locale, LOCALES, type Messages } from "@/lib/i18n";

import { ContactButton } from "./ContactButton";

/** The bar: the mark, the page's sections, the theme, the language and the contact. No way in: sign-up and sign-in are closed. */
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
          {HOME_SECTIONS.map((section) => (
            <NavBarLink key={section} href={anchorHref(section)} className="min-h-11">
              {t.bar[section]}
            </NavBarLink>
          ))}
        </NavBarItems>
        <NavBarActions>
          <ThemeToggle label={t.theme} variant="ghost" className="size-11" />
          <NavBarLanguage {...language} className="[&>button]:h-11 [&>button]:font-sans [&>button]:uppercase" />
          <span className="hidden lg:inline-flex">
            <ContactButton locale={locale} label={t.contact} />
          </span>
          <NavBarMobile openLabel={t.bar.openMenu} closeLabel={t.bar.closeMenu}>
            {HOME_SECTIONS.map((section) => (
              <NavBarMobileLink key={section} href={anchorHref(section)}>
                {t.bar[section]}
              </NavBarMobileLink>
            ))}
            <NavBarMobilePreferences label={t.bar.preferences}>
              <NavBarLanguage {...language} />
            </NavBarMobilePreferences>
          </NavBarMobile>
        </NavBarActions>
      </NavBarRoot>
    </div>
  );
}
