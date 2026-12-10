"use client";

import { AccountProfileCard, LanguagePicker } from "@krizaka/ui/account-settings";
import { SettingsLayout, SettingsRow, SettingsSection } from "@krizaka/ui/settings-layout";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { LOCALES, type Messages } from "@/lib/i18n";

const NAMES: Readonly<Record<string, string>> = { fr: "Français", en: "English" };

/** `/account` on @krizaka/ui's account settings: the profile card and the language (a change goes to the same page in that language). */
export function AccountSettingsPanel({
  locale,
  email,
  labels,
}: Readonly<{ locale: string; email: string; labels: Messages["account"]["settings"] }>) {
  const router = useRouter();
  return (
    <SettingsLayout
      variant="flat"
      className="w-full"
      title={labels.title}
      description={labels.description}
      nav={[{ id: "profile", label: labels.profileTitle, href: `/${locale}/account`, current: true }]}
      navLabel={labels.navigation}
      linkAs={Link}
    >
      <SettingsSection variant="flat" title={labels.profileTitle} description={labels.profileDescription}>
        <SettingsRow
          label={
            <AccountProfileCard
              compact
              name={email}
              email={email}
              verified
              verifiedLabel={labels.verified}
              unverifiedLabel={labels.unverified}
              avatar={{ defaultAvatar: { brand: "krizaka", tone: 1 } }}
            />
          }
        />
        <SettingsRow label={labels.language} description={labels.languageDescription}>
          <LanguagePicker
            showLabel={false}
            label={labels.language}
            value={locale}
            onValueChange={(code) => router.replace(`/${code}/account`)}
            languages={LOCALES.map((code) => ({ code, name: NAMES[code] ?? code }))}
          />
        </SettingsRow>
      </SettingsSection>
    </SettingsLayout>
  );
}
