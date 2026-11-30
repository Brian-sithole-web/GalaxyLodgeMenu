export const languageCodes = ["en", "es", "fr", "de", "it", "nl", "pt", "ar"] as const;

export type LanguageCode = (typeof languageCodes)[number];

export type LanguageChoice = {
  code: LanguageCode;
  nativeName: string;
  englishName: string;
};

/** The languages shown in the header menu, in the same order as the reference list. */
export const languageChoices: LanguageChoice[] = [
  { code: "en", nativeName: "English", englishName: "English" },
  { code: "es", nativeName: "Español", englishName: "Spanish" },
  { code: "fr", nativeName: "Français", englishName: "French" },
  { code: "de", nativeName: "Deutsch", englishName: "German" },
  { code: "it", nativeName: "Italiano", englishName: "Italian" },
  { code: "nl", nativeName: "Nederlands", englishName: "Dutch" },
  { code: "pt", nativeName: "Português", englishName: "Portuguese" },
  { code: "ar", nativeName: "عربي", englishName: "Arabic" },
];

/** Helper. True when a stored value is one of the supported language codes. */
export function isLanguageCode(value: string): value is LanguageCode {
  return languageCodes.some((languageCode) => languageCode === value);
}
