"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { PasswordField } from "@/components/auth/PasswordField";

type ResetPasswordFormProps = {
  token: string;
};

/**
 * Client form in src/components/auth.
 * Sets a new password with the token from the reset email.
 */
export function ResetPasswordForm({ token }: ResetPasswordFormProps) {
  const { t } = useLanguage();
  const [passwordValue, setPasswordValue] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  /** Event handler. Sends the new password with the reset token. */
  async function handleSubmit(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    if (passwordValue.trim().length < 8) {
      setPasswordError(t("passwordTooShort"));
      return;
    }
    setPasswordError("");
    const response = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password: passwordValue }),
    });
    setStatusMessage(response.ok ? t("passwordUpdated") : t("wrongPassword"));
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <PasswordField
        fieldId="new-password"
        label={t("newPassword")}
        passwordValue={passwordValue}
        autoComplete="new-password"
        onPasswordChange={setPasswordValue}
      />
      {passwordError ? <p className="field-error">{passwordError}</p> : null}
      <button type="submit" className="primary-button">
        {t("saveLodgeName")}
      </button>
      {statusMessage ? <p className="status-message">{statusMessage}</p> : null}
      <div className="auth-links">
        <Link href="/login" className="back-link">
          {t("signIn")}
        </Link>
      </div>
    </form>
  );
}
