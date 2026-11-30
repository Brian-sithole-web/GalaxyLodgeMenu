"use client";

import { useEffect, useId, useRef, useState } from "react";
import { languageChoices } from "@/lib/i18n/languages";
import { useLanguage } from "@/components/i18n/LanguageProvider";

/**
 * Control in src/components/i18n.
 * The language button and the list under it. The names stay in each language
 * so a person can find their own even when the rest of the screen is different.
 */
export function LanguageMenu() {
  const { languageCode, setLanguageCode, t } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!menuOpen) {
      return;
    }

    /** Event handler. Closes the list when the pointer lands outside it. */
    function handlePointerDown(pointerEvent: PointerEvent) {
      if (!menuRef.current?.contains(pointerEvent.target as Node)) {
        setMenuOpen(false);
      }
    }

    /** Event handler. Closes the list on Escape. */
    function handleKeyDown(keyEvent: KeyboardEvent) {
      if (keyEvent.key === "Escape") {
        setMenuOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  return (
    <div className="language-menu" ref={menuRef}>
      <button
        type="button"
        className={menuOpen ? "language-button open" : "language-button"}
        aria-label={t("language")}
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        aria-controls={menuId}
        onClick={() => setMenuOpen((currentlyOpen) => !currentlyOpen)}
      >
        <span aria-hidden="true">文A</span>
      </button>
      {menuOpen ? (
        <div className="language-list" id={menuId} role="menu">
          {languageChoices.map((languageChoice) => {
            const selected = languageChoice.code === languageCode;
            return (
              <button
                key={languageChoice.code}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                className={selected ? "language-option selected" : "language-option"}
                onClick={() => {
                  setLanguageCode(languageChoice.code);
                  setMenuOpen(false);
                }}
              >
                {languageChoice.nativeName} ( {languageChoice.englishName} )
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
