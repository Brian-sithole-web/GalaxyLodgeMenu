"use client";

import type { MessageKey } from "@/lib/i18n/englishMessages";
import { useLanguage } from "@/components/i18n/LanguageProvider";

type LocalizedSectionProps = {
  titleKey: MessageKey;
  summaryKey: MessageKey;
};

/**
 * Client section in src/components/i18n.
 * A placeholder page whose title and sentence follow the chosen language.
 */
export function LocalizedSection({ titleKey, summaryKey }: LocalizedSectionProps) {
  const { t } = useLanguage();

  return (
    <section className="admin-panel">
      <h2>{t(titleKey)}</h2>
      <p>{t(summaryKey)}</p>
    </section>
  );
}
