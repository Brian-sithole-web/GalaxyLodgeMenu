import type { ReactNode } from "react";
import Link from "next/link";
import { GalaxyLogo } from "@/components/brand/GalaxyLogo";
import { LanguageMenu } from "@/components/i18n/LanguageMenu";

type AuthScreenProps = {
  children: ReactNode;
  /** Login uses the lodge photo. Other auth pages stay on the plain page color. */
  backdrop?: "lodge";
};

/**
 * Layout component in src/components/auth.
 * Centers the white auth card and places the logo above whatever form the page passes in.
 * The optional lodge backdrop is the creek photo behind the login card only.
 */
export function AuthScreen({ children, backdrop }: AuthScreenProps) {
  const screenClassName = backdrop === "lodge" ? "auth-screen auth-screen-lodge" : "auth-screen";

  return (
    <main className={screenClassName}>
      <div className="auth-language">
        <LanguageMenu />
      </div>
      <section className="auth-card">
        <div className="auth-logo">
          <GalaxyLogo />
        </div>
        {children}
      </section>
      <p className="auth-copyright">
        <Link href="/login">© 2026 THE GALAXY SPACE | All Rights Reserved</Link>
      </p>
    </main>
  );
}
