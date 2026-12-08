"use client";

import { useState, type FormEvent } from "react";
import { useLanguage } from "@/components/i18n/LanguageProvider";

/**
 * Floating help on the staff screens.
 * Answers the three questions staff ask most, from the lodge itself.
 */
export function NeedHelpButton() {
  const { t } = useLanguage();
  const [helpOpen, setHelpOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");

  /** Event handler. Picks the help note that matches the question. */
  function handleAsk(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    const asked = question.toLowerCase();
    if (asked.includes("password") || asked.includes("sign") || asked.includes("login")) {
      setAnswer(t("helpPassword"));
      return;
    }
    if (asked.includes("menu") || asked.includes("dish") || asked.includes("food")) {
      setAnswer(t("helpMenu"));
      return;
    }
    setAnswer(t("helpOrders"));
  }

  return (
    <div className="need-help">
      {helpOpen ? (
        <form className="need-help-note" onSubmit={handleAsk}>
          <label>
            {t("helpAsk")}
            <input value={question} onChange={(changeEvent) => setQuestion(changeEvent.target.value)} />
          </label>
          <button type="submit">{t("orderUpdatesContinue")}</button>
          {answer ? <p>{answer}</p> : null}
        </form>
      ) : null}
      <button type="button" className="need-help-button" onClick={() => setHelpOpen((currentlyOpen) => !currentlyOpen)}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="currentColor"
            d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9l-4 3v-3H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"
          />
        </svg>
        {t("needHelp")}
      </button>
    </div>
  );
}
