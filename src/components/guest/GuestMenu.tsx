"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { GalaxyLogo } from "@/components/brand/GalaxyLogo";
import { LodgeHome } from "@/components/guest/LodgeHome";
import { useLodgeService } from "@/components/floor/useLodgeService";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { isValidEmailAddress } from "@/lib/emailAddress";
import { readGuestUpdateEmail, saveGuestUpdateEmail } from "@/lib/lodgeSession";
import {
  formatOrderTotal,
  normalizeTaxRate,
  ordersForGuestEmail,
  type OrderLine,
  type PaymentMethod,
} from "@/lib/lodgeService";
import { orderUpdateTemplate } from "@/lib/orderUpdateTemplate";
import { orderMailMessageKey, type OrderMailNotice } from "@/lib/requestOrderUpdateMail";
import { rememberGuestBookEmail } from "@/lib/lodgeSync";
import { formatMenuPrice, type MenuCatalog, type MenuItem } from "@/lib/menuCatalog";
import { useMenuCatalog } from "@/components/menus/useMenuCatalog";

const cartStorageKey = "galaxylodge-guest-cart";
const specialsChoice = "specials";

type GuestPrice = {
  priceId: string;
  label: string;
  unitAmount: number;
};

type GuestDish = {
  itemId: string;
  itemName: string;
  description: string;
  photoDataUrl: string;
  prices: GuestPrice[];
  featured: boolean;
  soldOut: boolean;
  categoryId: string;
  categoryName: string;
  menuName: string;
};

type CartLine = OrderLine;

type GuestMenuProps = {
  /** The updates page opens on lodge messages. A scan of the menu opens the food list. */
  initialScreen?: "home" | "menu" | "updates";
};

/**
 * Client screen in src/components/guest.
 * The customer menu. Adding a dish updates the cart badge and the cart totals.
 * Placing the order writes the same invoice the floor, Food orders, and the dashboard read,
 * then asks the server to mail that stage to the email stored on the invoice.
 * A scan opens the menu with no email on file. The customer types their own email and places that scan's order.
 */
export function GuestMenu({ initialScreen = "home" }: GuestMenuProps) {
  const { t, languageCode } = useLanguage();
  const { lodgeService, replaceLodgeService } = useLodgeService();
  const menuCatalog = useMenuCatalog();
  const [categoryId, setCategoryId] = useState(specialsChoice);
  const [searchText, setSearchText] = useState("");
  const [cartLines, setCartLines] = useState<CartLine[]>([]);
  const [cartReady, setCartReady] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackName, setFeedbackName] = useState("");
  const [feedbackEmail, setFeedbackEmail] = useState("");
  const [feedbackTableId, setFeedbackTableId] = useState("");
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [feedbackNote, setFeedbackNote] = useState("");
  const [feedbackError, setFeedbackError] = useState("");
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [tableId, setTableId] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [tipPercent, setTipPercent] = useState(0);
  const [formError, setFormError] = useState("");
  const [placedInvoiceId, setPlacedInvoiceId] = useState("");
  const [updateEmail, setUpdateEmail] = useState("");
  const [emailPendingConfirmation, setEmailPendingConfirmation] = useState("");
  const [confirmedUpdateEmail, setConfirmedUpdateEmail] = useState("");
  const [updateEmailError, setUpdateEmailError] = useState("");
  const [guestScreen, setGuestScreen] = useState<"home" | "menu" | "updates">(initialScreen);
  const [orderMailNotice, setOrderMailNotice] = useState<OrderMailNotice | "">("");
  const [orderMailAddress, setOrderMailAddress] = useState("");

  const dishes = useMemo(() => (menuCatalog ? dishesFromCatalog(menuCatalog) : []), [menuCatalog]);

  useEffect(() => {
    if (!window.sessionStorage.getItem("galaxylodge-scan-counted")) {
      window.sessionStorage.setItem("galaxylodge-scan-counted", "1");
      void fetch("/api/scans", { method: "POST" });
    }
    setConfirmedUpdateEmail(readGuestUpdateEmail());
    const tableFromScan = new URLSearchParams(window.location.search).get("table") ?? "";
    if (tableFromScan) {
      setTableId(tableFromScan);
    }
    const storedCart = window.localStorage.getItem(cartStorageKey);
    if (storedCart) {
      try {
        const parsedCart = JSON.parse(storedCart) as CartLine[];
        if (Array.isArray(parsedCart)) {
          setCartLines(parsedCart.filter((line) => line.quantity > 0));
        }
      } catch {
        setCartLines([]);
      }
    }
    setCartReady(true);
  }, []);

  useEffect(() => {
    if (cartReady) {
      window.localStorage.setItem(cartStorageKey, JSON.stringify(cartLines));
    }
  }, [cartLines, cartReady]);

  const categories = useMemo(() => {
    const seenCategoryIds = new Set<string>();
    return dishes.filter((dish) => {
      if (seenCategoryIds.has(dish.categoryId)) {
        return false;
      }
      seenCategoryIds.add(dish.categoryId);
      return true;
    });
  }, [dishes]);

  const visibleDishes = dishes.filter((dish) => {
    const matchesCategory =
      categoryId === specialsChoice ? dish.featured : dish.categoryId === categoryId;
    const query = searchText.trim().toLowerCase();
    const matchesSearch =
      query.length === 0 ||
      dish.itemName.toLowerCase().includes(query) ||
      dish.description.toLowerCase().includes(query);
    return matchesCategory && matchesSearch;
  });

  const cartCount = cartLines.reduce((total, line) => total + line.quantity, 0);
  const cartTotal = cartLines.reduce((total, line) => total + line.quantity * line.unitAmount, 0);

  const guestOrders =
    lodgeService && confirmedUpdateEmail ? ordersForGuestEmail(lodgeService, confirmedUpdateEmail) : [];

  /** Event handler. Opens the email step. Order messages stay hidden until the guest presses Yes. */
  function openOrderUpdates() {
    setUpdateEmail((currentEmail) => currentEmail || guestEmail);
    setGuestScreen("updates");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /** Event handler. Checks the email, then asks the guest to confirm it. */
  function handleContinueUpdateEmail() {
    const trimmedEmail = updateEmail.trim();
    if (!isValidEmailAddress(trimmedEmail)) {
      setUpdateEmailError(t("enterWorkingEmail"));
      return;
    }
    setUpdateEmailError("");
    setEmailPendingConfirmation(trimmedEmail);
  }

  /** Event handler. Yes keeps the email the customer just typed, for later order messages. */
  function confirmUpdateEmail() {
    if (!isValidEmailAddress(emailPendingConfirmation)) {
      setUpdateEmailError(t("enterWorkingEmail"));
      return;
    }
    const verifiedEmail = emailPendingConfirmation.trim();
    setUpdateEmailError("");
    saveGuestUpdateEmail(verifiedEmail);
    setConfirmedUpdateEmail(verifiedEmail);
    setEmailPendingConfirmation("");
  }

  /** Event handler. Returns to the email field so the guest can change it. */
  function declineUpdateEmail() {
    setUpdateEmailError("");
    setEmailPendingConfirmation("");
  }

  /** Event handler. Adds one priced dish, or removes it when the next count is zero. */
  function setDishQuantity(dish: GuestDish, price: GuestPrice, nextQuantity: number) {
    const lineId = `${dish.itemId}:${price.priceId}`;
    const lineName = price.label ? `${dish.itemName} (${price.label})` : dish.itemName;
    setPlacedInvoiceId("");
    setCartLines((currentLines) => {
      if (nextQuantity <= 0) {
        return currentLines.filter((line) => line.itemId !== lineId);
      }
      const existingLine = currentLines.find((line) => line.itemId === lineId);
      if (!existingLine) {
        return [
          ...currentLines,
          { itemId: lineId, itemName: lineName, quantity: nextQuantity, unitAmount: price.unitAmount },
        ];
      }
      return currentLines.map((line) => (line.itemId === lineId ? { ...line, quantity: nextQuantity } : line));
    });
  }

  /** Event handler. Empties this scan's cart and clears the message left by the last attempt. */
  function clearCart() {
    setCartLines([]);
    setFormError("");
    setPlacedInvoiceId("");
  }

  /** Event handler. Places this scan's order on the shared book, then asks the guest to press Yes. */
  async function handlePlaceOrder() {
    if (!lodgeService || cartLines.length === 0) {
      return;
    }
    const trimmedEmail = guestEmail.trim();
    if (!isValidEmailAddress(trimmedEmail)) {
      setFormError(t("enterWorkingEmail"));
      return;
    }
    const tipAmount = Math.round(cartTotal * tipPercent) / 100;
    const response = await fetch("/api/guest/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tableId: tableId || null,
        guestEmail: trimmedEmail,
        paymentMethod,
        lines: cartLines,
        languageCode,
        tipAmount,
      }),
    });
    if (!response.ok) {
      setFormError(t("orderPlaceFailed"));
      return;
    }
    const body = (await response.json()) as {
      order?: { invoiceId: string; guestEmail: string };
      lodge?: NonNullable<typeof lodgeService>;
      mail?: Exclude<OrderMailNotice, "skipped">;
    };
    rememberGuestBookEmail(trimmedEmail);
    if (body.lodge) {
      replaceLodgeService(body.lodge);
    }
    setOrderMailAddress(trimmedEmail);
    setOrderMailNotice(body.mail === "sent" || body.mail === "not_connected" || body.mail === "failed" ? body.mail : "failed");
    setCartLines([]);
    setFormError("");
    setGuestEmail("");
    setPlacedInvoiceId(body.order?.invoiceId ?? "");
    setUpdateEmail(trimmedEmail);
    setEmailPendingConfirmation(trimmedEmail);
    setCartOpen(false);
    setGuestScreen("updates");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /** Event handler. Saves the feedback form on the shared book. */
  async function handleSendFeedback() {
    if (!lodgeService) {
      return;
    }
    const trimmedEmail = feedbackEmail.trim();
    if (trimmedEmail && !isValidEmailAddress(trimmedEmail)) {
      setFeedbackError(t("enterValidEmail"));
      return;
    }
    const tableName = lodgeService.tables.find((diningTable) => diningTable.id === feedbackTableId)?.name ?? "";
    const response = await fetch("/api/guest/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        guestName: feedbackName,
        guestEmail: trimmedEmail,
        tableName,
        rating: feedbackRating,
        message: feedbackNote,
      }),
    });
    if (!response.ok) {
      setFeedbackError(t("feedbackPrompt"));
      return;
    }
    setFeedbackName("");
    setFeedbackEmail("");
    setFeedbackTableId("");
    setFeedbackRating(5);
    setFeedbackNote("");
    setFeedbackError("");
    setFeedbackMessage(t("feedbackSaved"));
  }

  return (
    <div className="guest-menu">
      <header className="guest-bar">
        <button
          type="button"
          className="guest-brand-button"
          aria-label={t("guestHome")}
          onClick={() => {
            setGuestScreen("home");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        >
          <GalaxyLogo width={136} />
        </button>
        <nav className="guest-nav">
          <button
            type="button"
            className={guestScreen === "home" ? "guest-nav-selected" : ""}
            onClick={() => {
              setGuestScreen("home");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            {t("guestHome")}
          </button>
          <button
            type="button"
            className={guestScreen === "menu" ? "guest-nav-selected" : ""}
            onClick={() => {
              setGuestScreen("menu");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            {t("guestFoodMenu")}
          </button>
          <button type="button" onClick={() => setFeedbackOpen(true)}>
            {t("guestFeedback")}
          </button>
          <button type="button" className="guest-cart-button" aria-label={t("yourCart")} onClick={() => setCartOpen(true)}>
            <CartIcon />
            {cartCount > 0 ? <span className="guest-badge">{cartCount}</span> : null}
          </button>
          <button type="button" aria-label={t("orderPlaced")} onClick={() => setCartOpen(true)}>
            <CheckIcon />
          </button>
          <button type="button" aria-label={t("tableService")} onClick={() => setCartOpen(true)}>
            <TableIcon />
          </button>
          <button
            type="button"
            className={guestScreen === "updates" ? "guest-login guest-nav-selected" : "guest-login"}
            onClick={openOrderUpdates}
          >
            {t("guestLogin")}
          </button>
        </nav>
      </header>

      {guestScreen === "home" ? (
        <LodgeHome
          viewMenuLabel={t("viewMenu")}
          openingHours={lodgeService?.openingHours}
          promotions={lodgeService?.promotions}
          onViewMenu={() => {
            setGuestScreen("menu");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      ) : null}

      {guestScreen === "updates" ? (
        <main className="guest-body order-updates">
          <header className="order-updates-intro">
            <p className="order-update-kicker">{t("orderUpdatesSignOff")}</p>
            <h2>{t("orderUpdatesTitle")}</h2>
            <p>{t("orderUpdatesLead")}</p>
            {orderMailNotice && orderMailNotice !== "skipped" ? (
              <p className="order-mail-notice">{t(orderMailMessageKey(orderMailNotice), { email: orderMailAddress })}</p>
            ) : null}
          </header>
          {emailPendingConfirmation ? (
            <section className="order-update-card">
              <p className="order-update-kicker">{t("orderUpdatesSignOff")}</p>
              <h3>{t("orderUpdatesVerifySubject")}</h3>
              <p className="order-update-email">{emailPendingConfirmation}</p>
              <p>{t("orderUpdatesVerifyBody", { email: emailPendingConfirmation })}</p>
              <div className="order-update-choices">
                <button type="button" className="guest-place" onClick={confirmUpdateEmail}>
                  {t("orderUpdatesYes")}
                </button>
                <button type="button" className="order-update-no" onClick={declineUpdateEmail}>
                  {t("orderUpdatesNo")}
                </button>
              </div>
              {updateEmailError ? <p className="guest-error">{updateEmailError}</p> : null}
            </section>
          ) : confirmedUpdateEmail ? null : (
            <form
              className="order-update-card"
              onSubmit={(submitEvent) => {
                submitEvent.preventDefault();
                handleContinueUpdateEmail();
              }}
            >
              <label>
                {t("orderUpdatesAskEmail")}
                <input
                  type="email"
                  value={updateEmail}
                  autoComplete="email"
                  onChange={(changeEvent) => setUpdateEmail(changeEvent.target.value)}
                />
              </label>
              {updateEmailError ? <p className="guest-error">{updateEmailError}</p> : null}
              <button type="submit" className="guest-place">
                {t("orderUpdatesContinue")}
              </button>
            </form>
          )}
          {!emailPendingConfirmation && confirmedUpdateEmail && guestOrders.length === 0 ? (
            <p className="order-update-empty">{t("orderUpdatesEmpty")}</p>
          ) : null}
          {!emailPendingConfirmation && confirmedUpdateEmail ? (
            <ul className="order-update-list">
              {guestOrders.map((foodOrder) => {
                const template = orderUpdateTemplate(foodOrder.orderProgress);
                const collectionPlace =
                  foodOrder.deliveryLabel || (foodOrder.diningKind === "dineIn" ? t("noTableChoice") : t("takeaway"));
                const lodgeName = lodgeService?.lodgeName || t("orderUpdatesSignOff");
                return (
                  <Fragment key={foodOrder.id}>
                  <li className="order-update-card">
                    <p className="order-update-kicker">{t("orderUpdatesSignOff")}</p>
                    <h3>{t("orderUpdatesThanksSubject")}</h3>
                    <p>
                      {t("orderUpdatesThanksBody", {
                        lodge: lodgeName,
                        invoice: foodOrder.invoiceId,
                      })}
                    </p>
                  </li>
                  <li className="order-update-card">
                    <p className="order-update-kicker">{t("orderUpdatesSignOff")}</p>
                    <h3>
                      {t(template.subjectKey, {
                        lodge: lodgeName,
                        invoice: foodOrder.invoiceId,
                        place: collectionPlace,
                      })}
                    </h3>
                    <p>
                      {t(template.bodyKey, {
                        lodge: lodgeName,
                        invoice: foodOrder.invoiceId,
                        place: collectionPlace,
                      })}
                    </p>
                    {foodOrder.lines.length > 0 ? (
                      <ul className="order-update-lines">
                        {foodOrder.lines.map((line) => (
                          <li key={`${foodOrder.id}-${line.itemId}`}>
                            {line.quantity} × {line.itemName}
                            {Number.isFinite(line.unitAmount)
                              ? ` — ${formatOrderTotal(line.quantity * line.unitAmount)}`
                              : ""}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    <p className="order-update-stage">
                      {t(foodOrder.orderProgress)} · {formatOrderTotal(foodOrder.totalAmount)}
                    </p>
                  </li>
                  </Fragment>
                );
              })}
            </ul>
          ) : null}
        </main>
      ) : null}

      {guestScreen === "menu" ? (
      <main className="guest-body">
        <form className="guest-search" onSubmit={(submitEvent) => submitEvent.preventDefault()}>
          <input
            value={searchText}
            placeholder={t("searchFood")}
            aria-label={t("searchFood")}
            onChange={(changeEvent) => setSearchText(changeEvent.target.value)}
          />
          <button type="submit" aria-label={t("searchFood")}>
            <SearchIcon />
          </button>
        </form>

        {placedInvoiceId ? (
          <p className="guest-placed">
            {t("orderPlaced")} · {placedInvoiceId}
          </p>
        ) : null}

        <section>
          <h2>{t("foodCategories")}</h2>
          <div className="guest-categories" role="tablist">
            <button
              type="button"
              className={categoryId === specialsChoice ? "selected" : ""}
              onClick={() => setCategoryId(specialsChoice)}
            >
              {t("todaysSpecials")}
            </button>
            {categories.map((category) => (
              <button
                key={category.categoryId}
                type="button"
                className={categoryId === category.categoryId ? "selected" : ""}
                onClick={() => setCategoryId(category.categoryId)}
              >
                {new Set(dishes.map((dish) => dish.menuName)).size > 1
                  ? `${category.menuName} · ${category.categoryName}`
                  : category.categoryName}
              </button>
            ))}
          </div>
        </section>

        <section className="guest-grid" aria-label={t("foodCategories")}>
          {visibleDishes.map((dish) => (
            <article key={dish.itemId} className="guest-card">
              <div className="guest-photo">
                {dish.photoDataUrl ? (
                  <img src={dish.photoDataUrl} alt={dish.itemName} />
                ) : (
                  <span aria-hidden="true">{dish.itemName.slice(0, 1)}</span>
                )}
              </div>
              <div className="guest-card-body">
                <p className="guest-type">{dish.categoryName}</p>
                <h3>{dish.itemName}</h3>
                <p>{dish.description}</p>
                {dish.soldOut ? (
                  <span className="guest-sold-out">{t("soldOut")}</span>
                ) : (
                  dish.prices.map((price) => {
                    const lineId = `${dish.itemId}:${price.priceId}`;
                    const quantity = cartLines.find((line) => line.itemId === lineId)?.quantity ?? 0;
                    const priceLabel = price.label
                      ? `${price.label} · ${formatMenuPrice(String(price.unitAmount))}`
                      : formatMenuPrice(String(price.unitAmount));
                    return (
                      <div key={price.priceId} className="guest-card-row">
                        <strong>{priceLabel}</strong>
                        {quantity === 0 ? (
                          <button
                            type="button"
                            className="guest-plus"
                            aria-label={`${t("increaseQuantity")} ${dish.itemName} ${price.label}`}
                            onClick={() => setDishQuantity(dish, price, 1)}
                          >
                            +
                          </button>
                        ) : (
                          <span className="guest-stepper">
                            <button
                              type="button"
                              aria-label={`${t("decreaseQuantity")} ${dish.itemName} ${price.label}`}
                              onClick={() => setDishQuantity(dish, price, quantity - 1)}
                            >
                              −
                            </button>
                            <span>{quantity}</span>
                            <button
                              type="button"
                              aria-label={`${t("increaseQuantity")} ${dish.itemName} ${price.label}`}
                              onClick={() => setDishQuantity(dish, price, Math.min(quantity + 1, 20))}
                            >
                              +
                            </button>
                          </span>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </article>
          ))}
        </section>
      </main>
      ) : null}

      {cartOpen ? (
        <div className="guest-drawer-backdrop" role="presentation" onClick={() => setCartOpen(false)}>
          <aside
            className="guest-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="guest-cart-title"
            onClick={(clickEvent) => clickEvent.stopPropagation()}
          >
            <header>
              <h2 id="guest-cart-title">{t("yourCart")}</h2>
              <button type="button" onClick={() => setCartOpen(false)} aria-label={t("close")}>
                ×
              </button>
            </header>
            {cartLines.length === 0 ? (
              <p>{t("cartEmpty")}</p>
            ) : (
              <ul className="guest-cart-lines">
                {cartLines.map((line) => (
                  <li key={line.itemId}>
                    <span>
                      {line.quantity} × {line.itemName}
                    </span>
                    <strong>{formatMenuPrice(String(line.quantity * line.unitAmount))}</strong>
                  </li>
                ))}
              </ul>
            )}
            <label>
              {t("tableService")}
              <select value={tableId} onChange={(changeEvent) => setTableId(changeEvent.target.value)}>
                <option value="">{t("noTableChoice")}</option>
                {(lodgeService?.tables ?? []).map((diningTable) => (
                  <option key={diningTable.id} value={diningTable.id}>
                    {diningTable.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("email")}
              <input
                type="email"
                value={guestEmail}
                placeholder="name@example.com"
                autoComplete="email"
                onChange={(changeEvent) => setGuestEmail(changeEvent.target.value)}
              />
            </label>
            <p className="order-update-hint">{t("orderUpdatesEmailHint")}</p>
            <label>
              {t("paymentFilter")}
              <select
                value={paymentMethod}
                onChange={(changeEvent) => setPaymentMethod(changeEvent.target.value as PaymentMethod)}
              >
                {lodgeService?.paymentSetup.cashEnabled !== false ? <option value="cash">{t("cash")}</option> : null}
                {lodgeService?.paymentSetup.cardEnabled !== false ? <option value="card">{t("card")}</option> : null}
              </select>
            </label>
            <label>
              {t("tip")}
              <select value={tipPercent} onChange={(changeEvent) => setTipPercent(Number(changeEvent.target.value))}>
                <option value={0}>{t("noTip")}</option>
                <option value={10}>10%</option>
                <option value={15}>15%</option>
                <option value={20}>20%</option>
              </select>
            </label>
            <p className="guest-cart-total">
              <span>{t("taxRate")}</span>
              <strong>{normalizeTaxRate(lodgeService?.taxRatePercent)}%</strong>
            </p>
            <p className="guest-cart-total">
              <span>{t("cartTotal")}</span>
              <strong>
                {formatMenuPrice(
                  String(cartTotal + (cartTotal * normalizeTaxRate(lodgeService?.taxRatePercent)) / 100 + (cartTotal * tipPercent) / 100),
                )}
              </strong>
            </p>
            {formError ? <p className="guest-error">{formError}</p> : null}
            <button type="button" className="guest-clear-cart" disabled={cartLines.length === 0} onClick={clearCart}>
              {t("clearCart")}
            </button>
            <button type="button" className="guest-place" disabled={cartLines.length === 0} onClick={handlePlaceOrder}>
              {t("placeOrder")}
            </button>
          </aside>
        </div>
      ) : null}

      {feedbackOpen ? (
        <div className="guest-drawer-backdrop" role="presentation" onClick={() => setFeedbackOpen(false)}>
          <form
            className="guest-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="guest-feedback-title"
            onClick={(clickEvent) => clickEvent.stopPropagation()}
            onSubmit={(submitEvent) => {
              submitEvent.preventDefault();
              handleSendFeedback();
            }}
          >
            <header>
              <h2 id="guest-feedback-title">{t("guestFeedback")}</h2>
              <button type="button" onClick={() => setFeedbackOpen(false)} aria-label={t("close")}>
                ×
              </button>
            </header>
            <label>
              {t("name")}
              <input value={feedbackName} maxLength={40} onChange={(changeEvent) => setFeedbackName(changeEvent.target.value)} />
            </label>
            <label>
              {t("email")}
              <input
                value={feedbackEmail}
                placeholder="guest@example.com"
                onChange={(changeEvent) => setFeedbackEmail(changeEvent.target.value)}
              />
            </label>
            <label>
              {t("tableService")}
              <select value={feedbackTableId} onChange={(changeEvent) => setFeedbackTableId(changeEvent.target.value)}>
                <option value="">{t("noTableChoice")}</option>
                {(lodgeService?.tables ?? []).map((diningTable) => (
                  <option key={diningTable.id} value={diningTable.id}>
                    {diningTable.name}
                  </option>
                ))}
              </select>
            </label>
            <fieldset className="guest-rating">
              <legend>{t("feedbackRating")}</legend>
              {[1, 2, 3, 4, 5].map((rating) => (
                <button
                  key={rating}
                  type="button"
                  className={rating <= feedbackRating ? "selected" : ""}
                  aria-pressed={rating === feedbackRating}
                  onClick={() => setFeedbackRating(rating)}
                >
                  {rating}
                </button>
              ))}
            </fieldset>
            <label>
              {t("feedbackPrompt")}
              <textarea
                value={feedbackNote}
                maxLength={280}
                onChange={(changeEvent) => setFeedbackNote(changeEvent.target.value)}
              />
            </label>
            {feedbackError ? <p className="guest-error">{feedbackError}</p> : null}
            {feedbackMessage ? <p>{feedbackMessage}</p> : null}
            <button type="submit" className="guest-place">
              {t("sendFeedback")}
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}

/** Helper. Visible dishes from every menu the admin has saved, including each price. */
function dishesFromCatalog(menuCatalog: MenuCatalog): GuestDish[] {
  return menuCatalog.menus.flatMap((lodgeMenu) =>
    lodgeMenu.categories
      .filter((category) => category.visible)
      .flatMap((category) =>
        category.items
          .filter((item) => item.visible)
          .map((item) => toGuestDish(item, category.id, category.name, lodgeMenu.name))
          .filter((dish): dish is GuestDish => dish !== null),
      ),
  );
}

function toGuestDish(item: MenuItem, categoryId: string, categoryName: string, menuName: string): GuestDish | null {
  const prices = item.prices.flatMap((price) => {
    const unitAmount = Number(price.amount);
    if (!Number.isFinite(unitAmount)) {
      return [];
    }
    return [{ priceId: price.id, label: price.label, unitAmount }];
  });
  if (prices.length === 0) {
    return null;
  }
  return {
    itemId: item.id,
    itemName: item.name,
    description: item.description,
    photoDataUrl: item.photoDataUrl,
    prices,
    featured: item.featured,
    soldOut: item.soldOut,
    categoryId,
    categoryName,
    menuName,
  };
}

/** Presentational helper. Cart mark in the guest bar. */
function CartIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M7 6h13l-1.4 8H8.2L7 6zm0 0L6.2 3H3v2h1.6l1.8 10.2A2 2 0 0 0 8.3 17H18v-2H8.6l-.2-1h11.2zM9 20a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zm8 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z" />
    </svg>
  );
}

/** Presentational helper. Check mark beside the cart. */
function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="none" stroke="currentColor" strokeWidth="1.8" d="M5 12.5 9.2 17 19 7" />
    </svg>
  );
}

/** Presentational helper. Table mark that opens the cart so the guest can choose a table. */
function TableIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M4 8h16v2H4zm2 3h2v7H6zm10 0h2v7h-2z" />
    </svg>
  );
}

/** Presentational helper. Search mark on the food field. */
function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="11" cy="11" r="6" fill="none" stroke="currentColor" strokeWidth="2" />
      <path stroke="currentColor" strokeWidth="2" d="M15.5 15.5 20 20" />
    </svg>
  );
}
