import { AuthScreen } from "@/components/auth/AuthScreen";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";
import { AuthTitle } from "@/components/i18n/AuthTitle";

/** Page in src/app/reset-password. Opened from the link in the reset email. */
export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const params = await searchParams;
  return (
    <AuthScreen>
      <AuthTitle titleKey="forgotTitle" />
      <ResetPasswordForm token={params.token ?? ""} />
    </AuthScreen>
  );
}
