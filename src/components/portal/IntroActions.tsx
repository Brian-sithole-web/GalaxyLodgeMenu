"use client";

import { useEffect, useId, useRef, useState } from "react";
import QRCode from "qrcode";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/components/i18n/LanguageProvider";

export const guestMenuPath = "/menu";

/**
 * Client component in src/components/portal.
 * The three header actions shared by the dashboard and Food orders.
 * The QR code, the copied link, and Open app all use the same guest menu address.
 */
export function IntroActions() {
  const { t } = useLanguage();
  const router = useRouter();
  const qrTitleId = useId();
  const qrActionRef = useRef<HTMLDivElement>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [menuLink, setMenuLink] = useState("");
  const [qrImageUrl, setQrImageUrl] = useState("");

  /** Event handler. Copies the guest menu address so a customer can open it. */
  async function copyMenuLink() {
    const copied = await writeCopiedText(guestMenuAddress());
    if (!copied) {
      return;
    }
    setLinkCopied(true);
    window.setTimeout(() => setLinkCopied(false), 1600);
  }

  /** Event handler. Opens or closes the scannable guest-menu code. */
  function toggleMenuQr() {
    setQrOpen((open) => !open);
  }

  useEffect(() => {
    if (!qrOpen) {
      return;
    }

    const nextMenuLink = guestMenuAddress();
    setMenuLink(nextMenuLink);
    let ignoreResult = false;

    createMenuQrImage(nextMenuLink)
      .then((imageUrl) => {
        if (!ignoreResult) {
          setQrImageUrl(imageUrl);
        }
      })
      .catch(() => {
        if (!ignoreResult) {
          setQrImageUrl("");
        }
      });

    /** Event handler. Closes the code when the pointer lands outside it. */
    function closeOnOutsidePointer(pointerEvent: MouseEvent) {
      if (!qrActionRef.current?.contains(pointerEvent.target as Node)) {
        setQrOpen(false);
      }
    }

    /** Event handler. Closes the code when Escape is pressed. */
    function closeOnEscape(keyEvent: KeyboardEvent) {
      if (keyEvent.key === "Escape") {
        setQrOpen(false);
      }
    }

    document.addEventListener("mousedown", closeOnOutsidePointer);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      ignoreResult = true;
      document.removeEventListener("mousedown", closeOnOutsidePointer);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [qrOpen]);

  const menuLinkIsLocal = menuLinkNeedsNetwork(menuLink);

  return (
    <div className="dashboard-intro-actions">
      <div className="intro-action" ref={qrActionRef}>
        <button
          type="button"
          className="dashboard-icon-button"
          aria-label={t("qrCode")}
          aria-expanded={qrOpen}
          aria-controls={qrOpen ? qrTitleId : undefined}
          onClick={toggleMenuQr}
        >
          <QrIcon />
        </button>
        <span className="intro-point">{t("guestMenu")}</span>
        {qrOpen ? (
          <div className="menu-qr-panel" role="dialog" aria-labelledby={qrTitleId}>
            <div className="menu-qr-heading">
              <p id={qrTitleId} className="menu-qr-title">
                {t("scanMenu")}
              </p>
              <button type="button" className="menu-qr-close" onClick={() => setQrOpen(false)}>
                {t("close")}
              </button>
            </div>
            {qrImageUrl ? (
              <img src={qrImageUrl} alt={t("scanMenu")} width={176} height={176} />
            ) : (
              <p className="menu-qr-waiting">{t("qrCode")}</p>
            )}
            <p className="menu-qr-link">{menuLink}</p>
            {menuLinkIsLocal ? <p className="menu-qr-note">{t("scanMenuNeedsNetwork")}</p> : null}
          </div>
        ) : null}
      </div>
      <div className="intro-action">
        <button
          type="button"
          className="dashboard-icon-button"
          aria-label={t("copyLink")}
          onClick={copyMenuLink}
        >
          <CopyIcon />
        </button>
        <span className="intro-point">{linkCopied ? t("linkCopied") : t("copyLink")}</span>
      </div>
      <div className="intro-action">
        <button type="button" className="open-app-button" onClick={() => router.push(guestMenuPath)}>
          <OpenAppIcon />
          {t("openApp")}
        </button>
        <span className="intro-point">{t("guestMenu")}</span>
      </div>
    </div>
  );
}

/** Helper. The absolute guest-menu address a phone should open. */
function guestMenuAddress(): string {
  return `${window.location.origin}${guestMenuPath}`;
}

/**
 * Helper. Draws a QR image for a menu address.
 * The image itself carries the address, so a camera opens the guest menu.
 */
function createMenuQrImage(menuLink: string): Promise<string> {
  return QRCode.toDataURL(menuLink, {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 440,
    color: { dark: "#12352f", light: "#ffffff" },
  });
}

/** Helper. A phone camera cannot leave the computer when the address is only localhost. */
function menuLinkNeedsNetwork(menuLink: string): boolean {
  if (!menuLink) {
    return false;
  }
  try {
    const hostName = new URL(menuLink).hostname;
    return hostName === "localhost" || hostName === "127.0.0.1" || hostName === "::1";
  } catch {
    return false;
  }
}

/** Helper. Writes text to the clipboard, then falls back to a hidden field if the browser blocks the clipboard. */
async function writeCopiedText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const copyField = document.createElement("textarea");
    copyField.value = text;
    copyField.setAttribute("readonly", "");
    copyField.style.position = "fixed";
    copyField.style.left = "-9999px";
    document.body.appendChild(copyField);
    copyField.select();
    const copied = document.execCommand("copy");
    document.body.removeChild(copyField);
    return copied;
  }
}

/** Presentational helper. QR mark. Opens the scannable guest-menu code. */
function QrIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M3 3h8v8H3zm2 2v4h4V5zM13 3h8v8h-8zm2 2v4h4V5zM3 13h8v8H3zm2 2v4h4v-4zM13 13h2v2h-2zm4 0h4v2h-2v2h-2zm-4 4h2v4h-2zm4 2h2v2h-4v-2h2z"
      />
    </svg>
  );
}

/** Presentational helper. Two sheets. Copies the menu link. */
function CopyIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="8" y="8" width="11" height="11" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
        d="M6 16H5.5A1.5 1.5 0 0 1 4 14.5v-9A1.5 1.5 0 0 1 5.5 4h9A1.5 1.5 0 0 1 16 5.5V6"
      />
    </svg>
  );
}

/** Presentational helper. The arrow on the Open app button. Opens Menus. */
function OpenAppIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M6 6h5v2H8v8h8v-3h2v5H6zm8 0h4v4h-2V9.4l-4.3 4.3-1.4-1.4L14.6 8H14z" />
    </svg>
  );
}
