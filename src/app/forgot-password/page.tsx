import { AuthScreen } from "@/components/auth/AuthScreen";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";
import { AuthTitle } from "@/components/i18n/AuthTitle";

/** Page in src/app/forgot-password. Same card chrome, used by the login link. */
export default function ForgotPasswordPage() {
  return (
    <AuthScreen>
      <AuthTitle titleKey="forgotTitle" />
      <ForgotPasswordForm />
    </AuthScreen>
  );
}
