"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { GalaxyLogo } from "@/components/brand/GalaxyLogo";
import { LanguageMenu } from "@/components/i18n/LanguageMenu";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import type { MessageKey } from "@/lib/i18n/englishMessages";
import { clearLodgeSession } from "@/lib/lodgeSession";

type AdminShellProps = {
  emailAddress: string;
  children: ReactNode;
};

const navigationItems = [
  { href: "/portal", labelKey: "navDashboard", icon: "home" },
  { href: "/portal/menus", labelKey: "navMenus", icon: "menu" },
  { href: "/portal/stores", labelKey: "navStores", icon: "store" },
  { href: "/portal/orders", labelKey: "navOrders", icon: "orders" },
  { href: "/portal/accounting", labelKey: "navAccounting", icon: "accounting" },
  { href: "/portal/tables", labelKey: "navTables", icon: "tables" },
  { href: "/portal/marketing", labelKey: "navMarketing", icon: "marketing" },
  { href: "/portal/reports", labelKey: "navReports", icon: "reports" },
  { href: "/portal/integrations", labelKey: "navIntegrations", icon: "integrations" },
  { href: "/portal/settings", labelKey: "navSettings", icon: "settings" },
] as const;

/**
 * Layout component in src/components/admin.
 * The signed-in workspace: Galaxy Space logo, left navigation, and the top toolbar.
 */
export function AdminShell({ emailAddress, children }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useLanguage();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [navigationReady, setNavigationReady] = useState(false);
  const [darkTheme, setDarkTheme] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(max-width: 800px)").matches) {
      setSidebarOpen(false);
    }
    setNavigationReady(true);
  }, []);

  useEffect(() => {
    /** Event handler. Keeps the fullscreen icon in step with the browser. */
    function syncFullscreen() {
      setFullscreen(Boolean(document.fullscreenElement));
    }

    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  /** Event handler. Leaves the admin and returns to the login card. */
  function handleSignOut() {
    void fetch("/api/auth/logout", { method: "POST" });
    clearLodgeSession();
    router.replace("/login");
  }

  /** Event handler. Fills the screen, or returns to the normal window. */
  function toggleFullscreen() {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
      return;
    }
    void document.documentElement.requestFullscreen();
  }

  const pageTitle = t(titleKeyForPath(pathname));

  /** Event handler. Closes the phone menu after a section is chosen. A wide screen keeps it open. */
  function closeNavigationOnPhone() {
    if (window.matchMedia("(max-width: 800px)").matches) {
      setSidebarOpen(false);
    }
  }

  const shellClassName = [
    darkTheme ? "admin-shell dark" : "admin-shell",
    navigationReady ? "nav-ready" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={shellClassName}>
      {sidebarOpen ? (
        <button type="button" className="admin-sidebar-backdrop" aria-label={t("toggleNavigation")} onClick={() => setSidebarOpen(false)} />
      ) : null}
      <aside className={sidebarOpen ? "admin-sidebar" : "admin-sidebar collapsed"}>
        <Link href="/portal" className="admin-brand">
          <GalaxyLogo width={168} />
        </Link>
        <nav className="admin-nav" aria-label={t("admin")}>
          {navigationItems.map((navigationItem) => {
            const active =
              navigationItem.href === "/portal"
                ? pathname === "/portal"
                : pathname.startsWith(navigationItem.href);
            return (
              <Link
                key={navigationItem.href}
                href={navigationItem.href}
                className={active ? "admin-nav-link active" : "admin-nav-link"}
                onClick={closeNavigationOnPhone}
              >
                <NavIcon name={navigationItem.icon} />
                <span>{t(navigationItem.labelKey)}</span>
              </Link>
            );
          })}
        </nav>
      </aside>
      <div className="admin-content">
        <header className="admin-toolbar">
          <button
            type="button"
            className="toolbar-icon-button"
            aria-label={t("toggleNavigation")}
            onClick={() => setSidebarOpen((currentlyOpen) => !currentlyOpen)}
          >
            <NavIcon name="bars" />
          </button>
          <h1 className="admin-page-title">{pageTitle}</h1>
          <div className="admin-toolbar-actions">
            <ThemeSwitch
              darkTheme={darkTheme}
              label={darkTheme ? t("switchToLight") : t("switchToDark")}
              onToggle={() => setDarkTheme((currentlyDark) => !currentlyDark)}
            />
            <LanguageMenu />
            <button
              type="button"
              className="toolbar-icon-button"
              aria-pressed={fullscreen}
              aria-label={fullscreen ? t("exitFullscreen") : t("fullscreen")}
              onClick={toggleFullscreen}
            >
              <NavIcon name={fullscreen ? "fullscreenExit" : "fullscreen"} />
            </button>
            <AccountMenu emailAddress={emailAddress} onSignOut={handleSignOut} />
          </div>
        </header>
        <div className="admin-page">{children}</div>
      </div>
    </div>
  );
}

function titleKeyForPath(pathname: string): MessageKey {
  if (pathname.includes("/menu-editor")) {
    return "menuEditor";
  }
  if (pathname.includes("/audit")) {
    return "tableAudit";
  }
  const match = navigationItems.find((navigationItem) =>
    navigationItem.href === "/portal" ? pathname === "/portal" : pathname.startsWith(navigationItem.href),
  );
  return match?.labelKey ?? "admin";
}

type AccountMenuProps = {
  emailAddress: string;
  onSignOut: () => void;
};

/**
 * Control in src/components/admin.
 * The teal account button. The signed-in email is shown only here, as the welcome line.
 */
function AccountMenu({ emailAddress, onSignOut }: AccountMenuProps) {
  const { t } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const [greetingKey, setGreetingKey] = useState<MessageKey>("greetingMorning");
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) {
      setGreetingKey("greetingMorning");
    } else if (hour < 18) {
      setGreetingKey("greetingAfternoon");
    } else {
      setGreetingKey("greetingEvening");
    }
  }, []);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }

    /** Event handler. Closes the account list when the pointer lands outside it. */
    function handlePointerDown(pointerEvent: PointerEvent) {
      if (!menuRef.current?.contains(pointerEvent.target as Node)) {
        setMenuOpen(false);
      }
    }

    /** Event handler. Closes the account list on Escape. */
    function handleKeyDown(keyEvent: KeyboardEvent) {
      if (keyEvent.key === "Escape") {
        setMenuOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  return (
    <div className="account-menu" ref={menuRef}>
      <button
        type="button"
        className={menuOpen ? "account-button open" : "account-button"}
        aria-label={t("accountMenu")}
        aria-expanded={menuOpen}
        aria-controls={menuId}
        onClick={() => setMenuOpen((currentlyOpen) => !currentlyOpen)}
      >
        <span className="account-logo">
          <Image src="/brand/galaxy-space-logo.png" alt="" width={1024} height={525} />
        </span>
        <NavIcon name="settings" />
      </button>
      {menuOpen ? (
        <div className="account-panel" id={menuId} role="menu">
          <p className="account-greeting">
            {t(greetingKey)}
            <span className="account-email">{emailAddress}</span>
          </p>
          <div className="account-actions">
            <Link className="account-row" role="menuitem" href="/portal/settings" onClick={() => setMenuOpen(false)}>
              <NavIcon name="settings" />
              <span>{t("restaurantSettings")}</span>
            </Link>
            <Link className="account-row" role="menuitem" href="/portal/settings" onClick={() => setMenuOpen(false)}>
              <NavIcon name="profile" />
              <span>{t("profileSettings")}</span>
            </Link>
            <button type="button" className="account-row" role="menuitem" onClick={onSignOut}>
              <NavIcon name="logout" />
              <span>{t("signOut")}</span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

type ThemeSwitchProps = {
  darkTheme: boolean;
  label: string;
  onToggle: () => void;
};

/**
 * Control in src/components/admin.
 * The light/dark switch in the toolbar. The teal knob sits on a gray track
 * and slides to the other end when dark mode is on.
 */
function ThemeSwitch({ darkTheme, label, onToggle }: ThemeSwitchProps) {
  return (
    <button
      type="button"
      className={darkTheme ? "theme-switch dark" : "theme-switch"}
      aria-pressed={darkTheme}
      aria-label={label}
      onClick={onToggle}
    >
      <span className="theme-switch-track" aria-hidden="true" />
      <span className="theme-switch-knob" aria-hidden="true">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="3.1" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            d="M12 3.4v2.3M12 18.3v2.3M3.4 12h2.3M18.3 12h2.3M6.05 6.05l1.65 1.65M16.3 16.3l1.65 1.65M17.95 6.05l-1.65 1.65M7.7 16.3l-1.65 1.65"
          />
        </svg>
      </span>
    </button>
  );
}

/** Presentational helper. Small line icons for the sidebar and toolbar. */
function NavIcon({ name }: { name: string }) {
  const common = { viewBox: "0 0 24 24", "aria-hidden": true as const };
  if (name === "fullscreen") {
    return (
      <svg {...common}>
        <path fill="currentColor" d="M4 9V4h5v2H6v3H4zm11-5h5v5h-2V6h-3V4zM4 15h2v3h3v2H4v-5zm13 3v-3h2v5h-5v-2h3z" />
      </svg>
    );
  }
  if (name === "fullscreenExit") {
    return (
      <svg {...common}>
        <path fill="currentColor" d="M9 4H7v3H4v2h5V4zm8 0h-5v5h5V7h-3V4zM4 15v2h3v3h2v-5H4zm11 0v5h2v-3h3v-2h-5z" />
      </svg>
    );
  }
  if (name === "profile") {
    return (
      <svg {...common}>
        <path fill="currentColor" d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4zm0 2c-3.3 0-8 1.7-8 5v1h16v-1c0-3.3-4.7-5-8-5z" />
      </svg>
    );
  }
  if (name === "logout") {
    return (
      <svg {...common}>
        <path fill="currentColor" d="M5 4h7v2H7v12h5v2H5V4zm9.2 3.2 1.4 1.4-2.6 2.6H21v2h-8l2.6 2.6-1.4 1.4L9.6 12z" />
      </svg>
    );
  }
  if (name === "bars") {
    return (
      <svg {...common}>
        <path fill="currentColor" d="M4 7h16v2H4zm0 4h16v2H4zm0 4h16v2H4z" />
      </svg>
    );
  }
  if (name === "sun") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="4" fill="currentColor" />
        <path fill="currentColor" d="M11 2h2v3h-2zm0 17h2v3h-2zM2 11h3v2H2zm17 0h3v2h-3zM4.2 5.6l1.4-1.4 2.1 2.1-1.4 1.4zm12.1 12.1 1.4-1.4 2.1 2.1-1.4 1.4zM5.6 19.8l-1.4-1.4 2.1-2.1 1.4 1.4zm12.1-12.1 2.1-2.1 1.4 1.4-2.1 2.1z" />
      </svg>
    );
  }
  if (name === "menu") {
    return (
      <svg {...common}>
        <path fill="currentColor" d="M5 5h14v3H5zm0 5.5h14v3H5zM5 16h9v3H5z" />
      </svg>
    );
  }
  if (name === "store") {
    return (
      <svg {...common}>
        <path fill="currentColor" d="M4 9 5.2 4h13.6L20 9v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-4 0zm2 4.2V20h5v-4h2v4h5v-6.8a5 5 0 0 1-2 .8 5 5 0 0 1-4-2 5 5 0 0 1-4 2 5 5 0 0 1-2-.8z" />
      </svg>
    );
  }
  if (name === "orders") {
    return (
      <svg {...common}>
        <path fill="currentColor" d="M7 3h10l1 4H6zm-1 6h12l-1 11H7z" />
      </svg>
    );
  }
  if (name === "accounting") {
    return (
      <svg {...common}>
        <path fill="currentColor" d="M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm1 4h10v2H7zm0 4h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2zM7 15h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2z" />
      </svg>
    );
  }
  if (name === "tables") {
    return (
      <svg {...common}>
        <path fill="currentColor" d="M3 9h18v2H3zm2-4h2v4H5zm12-4h2v4h-2zM5 11h2v7H5zm12 0h2v7h-2z" />
      </svg>
    );
  }
  if (name === "marketing") {
    return (
      <svg {...common}>
        <path fill="currentColor" d="M4 10v4h3l6 4V6L7 10zm12.5 2a3.5 3.5 0 0 0-1.5-2.9v5.8A3.5 3.5 0 0 0 16.5 12z" />
      </svg>
    );
  }
  if (name === "reports") {
    return (
      <svg {...common}>
        <path fill="currentColor" d="M5 19h3V10H5zm5.5 0h3V5h-3zm5.5 0h3v-7h-3z" />
      </svg>
    );
  }
  if (name === "integrations") {
    return (
      <svg {...common}>
        <path fill="currentColor" d="M8 8a3 3 0 1 1 2.8 3H9v2h1.8a3 3 0 1 1-2.8 3H8v-2h1.8A3 3 0 0 1 8 13v-2H6.2A3 3 0 1 1 8 8z" />
      </svg>
    );
  }
  if (name === "settings") {
    return (
      <svg {...common}>
        <path fill="currentColor" d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm8.2 3-1.6-.5a6.7 6.7 0 0 0-.6-1.4l.8-1.5-1.4-1.4-1.5.8a6.7 6.7 0 0 0-1.4-.6L14 5h-4l-.5 1.6a6.7 6.7 0 0 0-1.4.6l-1.5-.8-1.4 1.4.8 1.5c-.3.4-.5.9-.6 1.4L4 11v2l1.6.5c.1.5.3 1 .6 1.4l-.8 1.5 1.4 1.4 1.5-.8c.4.3.9.5 1.4.6L10 19h4l.5-1.6c.5-.1 1-.3 1.4-.6l1.5.8 1.4-1.4-.8-1.5c.3-.4.5-.9.6-1.4L20 13z" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path fill="currentColor" d="M4 10.5 12 4l8 6.5V20h-5v-5H9v5H4z" />
    </svg>
  );
}
