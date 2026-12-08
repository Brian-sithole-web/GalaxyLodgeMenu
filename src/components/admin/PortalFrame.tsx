"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { AdminShell } from "@/components/admin/AdminShell";

type PortalFrameProps = {
  children: ReactNode;
};

/**
 * Layout component in src/components/admin.
 * Blocks the workspace until this browser tab has a signed-in email.
 */
export function PortalFrame({ children }: PortalFrameProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [emailAddress, setEmailAddress] = useState("");

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/auth/session").then(async (response) => {
      if (cancelled) {
        return;
      }
      if (!response.ok) {
        router.replace(`/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      const body = (await response.json()) as { emailAddress: string };
      setEmailAddress(body.emailAddress);
    });
    return () => {
      cancelled = true;
    };
  }, [pathname, router]);

  if (!emailAddress) {
    return <main className="portal-screen" />;
  }

  return <AdminShell emailAddress={emailAddress}>{children}</AdminShell>;
}
