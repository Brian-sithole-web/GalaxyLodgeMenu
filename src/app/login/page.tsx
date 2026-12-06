import { AuthScreen } from "@/components/auth/AuthScreen";
import { LoginForm } from "@/components/auth/LoginForm";
import { AuthTitle } from "@/components/i18n/AuthTitle";

/** Page in src/app/login. The first screen of the admin: logo, then the sign-in card. */
export default function LoginPage() {
  return (
    <AuthScreen backdrop="lodge">
      <AuthTitle titleKey="logInTitle" />
      <LoginForm />
    </AuthScreen>
  );
}
