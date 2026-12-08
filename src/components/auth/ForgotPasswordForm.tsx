"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { isValidEmailAddress } from "@/lib/emailAddress";

/**
 * Client form in src/components/auth.
 * Asks the server to email a reset link to the account address.
 */
export function ForgotPasswordForm() {
  const { t } = useLanguage();
  const [emailAddress, setEmailAddress] = useState("");
  const [emailError, setEmailError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [resetPath, setResetPath] = useState("");

  /** Event handler. Asks the server to email a reset link. */
  async function handleSubmit(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    if (!isValidEmailAddress(emailAddress)) {
      setEmailError(t("enterValidEmail"));
      setStatusMessage("");
      setResetPath("");
      return;
    }

    setEmailError("");
    const response = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emailAddress: emailAddress.trim() }),
    });
    const body = (await response.json().catch(() => null)) as { sent?: boolean; reason?: string; resetPath?: string } | null;
    if (body?.resetPath) {
      setResetPath(body.resetPath);
      setStatusMessage(t("mailNotConnectedReset"));
      return;
    }
    setResetPath("");
    setStatusMessage(body?.sent ? t("resetEmailSent") : t("mailNotConnectedReset"));
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <p className="auth-copy">{t("resetCopy")}</p>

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
      {resetPath ? (
        <p className="status-message">
          <Link href={resetPath}>{t("newPassword")}</Link>
        </p>
      ) : null}

      <div className="auth-links">
        <Link href="/login" className="back-link">
          {t("back")}
        </Link>
      </div>
    </form>
  );
}
