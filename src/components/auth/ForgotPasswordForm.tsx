"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { isValidEmailAddress } from "@/lib/emailAddress";

/**
 * Client form in src/components/auth.
 * Collects an email for a password reset. Mail is not sent until an email service is connected.
 */
export function ForgotPasswordForm() {
  const { t } = useLanguage();
  const [emailAddress, setEmailAddress] = useState("");
  const [emailError, setEmailError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  /** Event handler. Validates the email and confirms the request on this page. */
  function handleSubmit(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    if (!isValidEmailAddress(emailAddress)) {
      setEmailError(t("enterValidEmail"));
      setStatusMessage("");
      return;
    }

    setEmailError("");
    setStatusMessage(t("resetSent"));
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <p className="auth-copy">
        {t("resetCopy")}
      </p>

      <div className="field">
        <label className="field-label" htmlFor="reset-email">
          {t("email")} <span className="required-mark">*</span>
        </label>
        <input
          id="reset-email"
          className="field-input"
          type="email"
          value={emailAddress}
          autoComplete="email"
          required
          onChange={(changeEvent) => setEmailAddress(changeEvent.target.value)}
        />
        {emailError ? <p className="field-error">{emailError}</p> : null}
      </div>

      <button type="submit" className="primary-button">
        {t("sendResetLink")}
      </button>

      {statusMessage ? <p className="status-message">{statusMessage}</p> : null}

      <div className="auth-links">
        <Link href="/login" className="back-link">
          {t("back")}
        </Link>
      </div>
    </form>
  );
}
