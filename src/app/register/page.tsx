import { AuthScreen } from "@/components/auth/AuthScreen";
import { NeedHelpButton } from "@/components/auth/NeedHelpButton";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { AuthTitle } from "@/components/i18n/AuthTitle";

/** Page in src/app/register. Sign-up card with the same logo and field layout. */
export default function RegisterPage() {
  return (
    <AuthScreen>
      <AuthTitle titleKey="signUp" subtitleKey="signUpSubtitle" />
      <RegisterForm />
      <NeedHelpButton />
    </AuthScreen>
  );
}
