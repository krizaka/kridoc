"use client";

import { AccountProfileCard, LanguagePicker } from "@krizaka/ui/account-settings";
import { SettingsLayout, SettingsRow, SettingsSection } from "@krizaka/ui/settings-layout";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { LOCALES, type Messages } from "@/lib/i18n";

import { PasswordChangeForm } from "./PasswordChangeForm";

const NAMES: Readonly<Record<string, string>> = { fr: "Français", en: "English" };

type SettingsLabels = Messages["account"]["settings"];

/** The « Password » section, anchored for the menu's `#password` link. */
function PasswordSection({ locale, labels }: Readonly<{ locale: string; labels: SettingsLabels }>) {
  return (
    <SettingsSection id="password" variant="flat" title={labels.passwordTitle} description={labels.passwordDescription}>
      <PasswordChangeForm
        locale={locale}
        labels={{
          formTitle: labels.passwordForm,
          current: labels.passwordCurrent,
          next: labels.passwordNext,
          nextHint: labels.passwordNextHint,
          submit: labels.passwordSubmit,
          done: labels.passwordDone,
          failed: labels.passwordFailed,
        }}
      />
    </SettingsSection>
  );
}

/** `/account` on @krizaka/ui's account settings: the profile card and the language (a change goes to the same page in that language). */
export function AccountSettingsPanel({
  locale,
  email,
  labels,
}: Readonly<{ locale: string; email: string; labels: SettingsLabels }>) {
  const router = useRouter();
  return (
    <SettingsLayout
      variant="flat"
      className="w-full"
      title={labels.title}
      description={labels.description}
      nav={[
        { id: "profile", label: labels.profileTitle, href: `/${locale}/account`, current: true },
        { id: "password", label: labels.passwordTitle, href: `/${locale}/account#password` },
      ]}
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
      <PasswordSection locale={locale} labels={labels} />
    </SettingsLayout>
  );
}
