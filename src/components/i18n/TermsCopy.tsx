"use client";

import Link from "next/link";
import { useLanguage } from "@/components/i18n/LanguageProvider";

/**
 * Client article in src/components/i18n.
 * The short terms page, in the language chosen on the sign-in screens.
 */
export function TermsCopy() {
  const { t } = useLanguage();

  return (
    <article className="terms-page">
      <h1>{t("termsTitle")}</h1>
      <p>{t("termsBody1")}</p>
      <p>{t("termsBody2")}</p>
      <p>
        <Link href="/register">{t("backToSignUp")}</Link>
      </p>
    </article>
  );
}
