import { AuthScreen } from "@/components/auth/AuthScreen";
import { TermsCopy } from "@/components/i18n/TermsCopy";

/** Page in src/app/terms. Short terms page linked from the sign-up checkbox. */
export default function TermsPage() {
  return (
    <AuthScreen>
      <TermsCopy />
    </AuthScreen>
  );
}
