"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { GoogleContinueButton } from "@/components/auth/GoogleContinueButton";
import { PasswordField } from "@/components/auth/PasswordField";
import { RobotCheck } from "@/components/auth/RobotCheck";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { isValidEmailAddress } from "@/lib/emailAddress";
import {
  forgetRememberedEmailAddress,
  readRememberedEmailAddress,
  rememberEmailAddress,
  readSafePortalPath,
  saveLodgeSession,
} from "@/lib/lodgeSession";

/**
 * Client form in src/components/auth.
 * Collects email, password, remember-me, and the robot check, then opens the portal.
 * Accounts are not stored on a server yet. Only the email is kept in this browser.
 */
export function LoginForm() {
  const router = useRouter();
  const { t } = useLanguage();
  const [emailAddress, setEmailAddress] = useState("");
  const [passwordValue, setPasswordValue] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [robotConfirmed, setRobotConfirmed] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [robotError, setRobotError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  useEffect(() => {
    const rememberedEmailAddress = readRememberedEmailAddress();
    if (rememberedEmailAddress) {
      setEmailAddress(rememberedEmailAddress);
      setRememberMe(true);
    }
  }, []);

  /** Event handler. Google sign-in is visible, but not connected. */
  function handleGoogleContinue() {
    setStatusMessage(t("googleSignInLater"));
  }

  /** Event handler. Checks the password on the server, then opens the portal. */
  async function handleSubmit(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    setStatusMessage("");

    const nextEmailError = isValidEmailAddress(emailAddress) ? "" : t("enterValidEmail");
    const nextPasswordError = passwordValue.trim().length >= 8 ? "" : t("passwordTooShort");
    const nextRobotError = robotConfirmed ? "" : t("confirmRobot");

    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);
    setRobotError(nextRobotError);

    if (nextEmailError || nextPasswordError || nextRobotError) {
      return;
    }

    const trimmedEmailAddress = emailAddress.trim();
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emailAddress: trimmedEmailAddress, password: passwordValue }),
    });
    if (!response.ok) {
      setStatusMessage(t("wrongPassword"));
      return;
    }

    if (rememberMe) {
      rememberEmailAddress(trimmedEmailAddress);
    } else {
      forgetRememberedEmailAddress();
    }

    saveLodgeSession({ emailAddress: trimmedEmailAddress });
    const nextPath = readSafePortalPath(new URLSearchParams(window.location.search).get("next"));
    router.push(nextPath ?? "/portal");
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <GoogleContinueButton onGoogleContinue={handleGoogleContinue} />
      {statusMessage ? <p className="status-message">{statusMessage}</p> : null}

      <div className="or-divider">
        <span>{t("or")}</span>
      </div>

      <div className="field">
        <label className="field-label" htmlFor="email-address">
          {t("email")} <span className="required-mark">*</span>
        </label>
        <input
          id="email-address"
          className="field-input"
          type="email"
          value={emailAddress}
          autoComplete="email"
          required
          onChange={(changeEvent) => setEmailAddress(changeEvent.target.value)}
        />
        {emailError ? <p className="field-error">{emailError}</p> : null}
      </div>

      <PasswordField
        fieldId="password"
        label={t("password")}
        passwordValue={passwordValue}
        autoComplete="current-password"
        onPasswordChange={setPasswordValue}
      />
      {passwordError ? <p className="field-error field-error-offset">{passwordError}</p> : null}

      <label className="remember-row">
        <input
          type="checkbox"
          checked={rememberMe}
          onChange={(changeEvent) => setRememberMe(changeEvent.target.checked)}
        />
        {t("remember")}
      </label>

      <RobotCheck robotConfirmed={robotConfirmed} onRobotConfirmedChange={setRobotConfirmed} />
      {robotError ? <p className="field-error field-error-tight">{robotError}</p> : null}

      <button type="submit" className="primary-button">
        {t("signIn")}
      </button>

      <div className="auth-links">
        <Link href="/forgot-password">{t("forgotPassword")}</Link>
        <p className="auth-prompt">
          {t("noAccount")} <Link href="/register">{t("signUp")}</Link>
        </p>
      </div>
    </form>
  );
}
