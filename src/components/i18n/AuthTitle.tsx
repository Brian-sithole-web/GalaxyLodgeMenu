"use client";

import type { MessageKey } from "@/lib/i18n/englishMessages";
import { useLanguage } from "@/components/i18n/LanguageProvider";

type AuthTitleProps = {
  titleKey: MessageKey;
  subtitleKey?: MessageKey;
};

/**
 * Presentational heading in src/components/i18n.
 * The title on a sign-in card, translated with the rest of the admin.
 */
export function AuthTitle({ titleKey, subtitleKey }: AuthTitleProps) {
  const { t } = useLanguage();

  return (
    <>
      <h1 className={subtitleKey ? "auth-heading" : "auth-title"}>{t(titleKey)}</h1>
      {subtitleKey ? <p className="auth-subtitle">{t(subtitleKey)}</p> : null}
    </>
  );
}
