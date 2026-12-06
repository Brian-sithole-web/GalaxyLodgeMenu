"use client";

import { useState, type ChangeEvent } from "react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import type { MessageKey } from "@/lib/i18n/englishMessages";
import { translateCatalogPhrase } from "@/lib/i18n/translations";
import {
  ingredientWarnings,
  itemLabels,
  readDishPhotoFile,
  serviceModes,
  type MenuCategory,
  type MenuItem,
  type ModifierGroup,
} from "@/lib/menuCatalog";
import { createMenuRecordId } from "@/lib/menuCatalog";

type ItemDialogProps = {
  item: MenuItem;
  categoryName: string;
  categories: MenuCategory[];
  modifierGroups: ModifierGroup[];
  onCancel: () => void;
  onSave: (item: MenuItem, dishTypeName: string) => void;
};

const itemTabs = ["Item information", "Price options", "Modifier options", "Localize"] as const;
type ItemTab = (typeof itemTabs)[number];

const itemTabLabels: Record<ItemTab, MessageKey> = {
  "Item information": "itemInformation",
  "Price options": "priceOptions",
  "Modifier options": "modifierOptions",
  Localize: "localizeTab",
};

/**
 * Dialog in src/components/menus.
 * The four tabs used when a dish is added or edited.
 */
export function ItemDialog({ item, categoryName, categories, modifierGroups, onCancel, onSave }: ItemDialogProps) {
  const { t } = useLanguage();
  const [draftItem, setDraftItem] = useState(item);
  const [dishType, setDishType] = useState(categoryName);
  const [activeTab, setActiveTab] = useState<ItemTab>("Item information");
  const [formError, setFormError] = useState("");

  /** Event handler. Keeps the draft item in sync as a field changes. */
  function updateDraftItem(partialItem: Partial<MenuItem>) {
    setDraftItem((currentItem) => ({ ...currentItem, ...partialItem }));
  }

  function toggleValue(values: string[], value: string): string[] {
    return values.includes(value) ? values.filter((current) => current !== value) : [...values, value];
  }

  /** Event handler. Stores the chosen picture on the draft dish after it has been shrunk. */
  async function handlePhotoChosen(changeEvent: ChangeEvent<HTMLInputElement>) {
    const pictureFile = changeEvent.target.files?.[0];
    changeEvent.target.value = "";
    if (!pictureFile) {
      return;
    }
    const photoResult = await readDishPhotoFile(pictureFile);
    if ("failure" in photoResult) {
      const failureMessage =
        photoResult.failure === "too-large"
          ? t("pictureTooLarge")
          : photoResult.failure === "not-image"
            ? t("pictureMustBeImage")
            : t("pictureUnreadable");
      setFormError(failureMessage);
      return;
    }
    setFormError("");
    updateDraftItem({ photoDataUrl: photoResult.photoDataUrl });
  }

  /** Event handler. Requires a name, a type, and at least one price, then returns the dish to the editor. */
  function handleSave() {
    if (!draftItem.name.trim()) {
      setFormError(t("enterItemName"));
      setActiveTab("Item information");
      return;
    }
    if (!dishType.trim()) {
      setFormError(t("enterDishType"));
      setActiveTab("Item information");
      return;
    }
    const pricedOptions = draftItem.prices.filter((price) => price.amount.trim());
    if (pricedOptions.length === 0) {
      setFormError(t("addPriceRequired"));
      setActiveTab("Price options");
      return;
    }
    onSave({ ...draftItem, name: draftItem.name.trim(), prices: pricedOptions }, dishType.trim());
  }

  return (
    <div className="dialog-backdrop" role="presentation">
      <section className="dialog-card wide" role="dialog" aria-labelledby="item-dialog-title">
        <header className="dialog-header">
          <h2 id="item-dialog-title">{item.name ? t("editItem") : t("addItem")}</h2>
          <button type="button" className="text-button" onClick={onCancel}>
            Close
          </button>
        </header>
        <div className="tab-row" role="tablist">
          {itemTabs.map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={activeTab === tab}
              className={activeTab === tab ? "tab-button active" : "tab-button"}
              onClick={() => setActiveTab(tab)}
            >
              {t(itemTabLabels[tab])}
            </button>
          ))}
        </div>

        {activeTab === "Item information" ? (
          <div className="dialog-body">
            <p className="field-label">{t("dishPicture")}</p>
            {draftItem.photoDataUrl ? (
              <img className="dish-photo-preview" src={draftItem.photoDataUrl} alt="" />
            ) : null}
            <div className="choice-row">
              <label className="secondary-button">
                {t("choosePicture")}
                <input className="visually-hidden-file" type="file" accept="image/*" onChange={handlePhotoChosen} />
              </label>
              {draftItem.photoDataUrl ? (
                <button type="button" className="text-button" onClick={() => updateDraftItem({ photoDataUrl: "" })}>
                  {t("removePicture")}
                </button>
              ) : null}
            </div>
            <label className="field-label" htmlFor="item-type">
              {t("dishType")} <span className="required-mark">*</span>
            </label>
            <input
              id="item-type"
              className="field-input"
              list="dish-type-options"
              placeholder={t("dishTypeExample")}
              value={dishType}
              onChange={(changeEvent) => setDishType(changeEvent.target.value)}
            />
            <datalist id="dish-type-options">
              {categories.map((category) => (
                <option key={category.id} value={category.name} />
              ))}
            </datalist>
            <label className="field-label" htmlFor="item-name">
              {t("name")} <span className="required-mark">*</span>
            </label>
            <input
              id="item-name"
              className="field-input"
              value={draftItem.name}
              onChange={(changeEvent) => updateDraftItem({ name: changeEvent.target.value })}
            />
            <label className="field-label" htmlFor="item-description">
              {t("description")}
            </label>
            <textarea
              id="item-description"
              className="field-input field-textarea"
              value={draftItem.description}
              onChange={(changeEvent) => updateDraftItem({ description: changeEvent.target.value })}
            />
            <p className="field-label">{t("labels")}</p>
            <div className="choice-row">
              {itemLabels.map((label) => (
                <label key={label} className="choice-chip">
                  <input
                    type="checkbox"
                    checked={draftItem.labels.includes(label)}
                    onChange={() => updateDraftItem({ labels: toggleValue(draftItem.labels, label) })}
                  />
                  {translateCatalogPhrase(label, t)}
                </label>
              ))}
            </div>
            <p className="field-label">{t("showFor")}</p>
            <div className="choice-row">
              {serviceModes.map((serviceMode) => (
                <label key={serviceMode} className="choice-chip">
                  <input
                    type="checkbox"
                    checked={draftItem.serviceModes.includes(serviceMode)}
                    onChange={() =>
                      updateDraftItem({ serviceModes: toggleValue(draftItem.serviceModes, serviceMode) })
                    }
                  />
                  {translateCatalogPhrase(serviceMode, t)}
                </label>
              ))}
            </div>
            <div className="inline-fields">
              <input
                className="field-input"
                placeholder={t("size")}
                value={draftItem.size}
                onChange={(changeEvent) => updateDraftItem({ size: changeEvent.target.value })}
              />
              <input
                className="field-input"
                placeholder={t("unit")}
                value={draftItem.unit}
                onChange={(changeEvent) => updateDraftItem({ unit: changeEvent.target.value })}
              />
              <input
                className="field-input"
                placeholder={t("prepMinutes")}
                value={draftItem.prepTimeMinutes}
                onChange={(changeEvent) => updateDraftItem({ prepTimeMinutes: changeEvent.target.value })}
              />
            </div>
            <p className="field-label">{t("ingredientWarningsLabel")}</p>
            <div className="choice-row">
              {ingredientWarnings.map((warning) => (
                <label key={warning} className="choice-chip">
                  <input
                    type="checkbox"
                    checked={draftItem.ingredientWarnings.includes(warning)}
                    onChange={() =>
                      updateDraftItem({
                        ingredientWarnings: toggleValue(draftItem.ingredientWarnings, warning),
                      })
                    }
                  />
                  {translateCatalogPhrase(warning, t)}
                </label>
              ))}
            </div>
            <label className="remember-row">
              <input
                type="checkbox"
                checked={draftItem.featured}
                onChange={(changeEvent) => updateDraftItem({ featured: changeEvent.target.checked })}
              />
              {t("featuredHome")}
            </label>
            <label className="remember-row">
              <input
                type="checkbox"
                checked={draftItem.soldOut}
                onChange={(changeEvent) => updateDraftItem({ soldOut: changeEvent.target.checked })}
              />
              {t("soldOut")}
            </label>
            <label className="remember-row">
              <input
                type="checkbox"
                checked={draftItem.visible}
                onChange={(changeEvent) => updateDraftItem({ visible: changeEvent.target.checked })}
              />
              {t("visibleGuests")}
            </label>
          </div>
        ) : null}

        {activeTab === "Price options" ? (
          <div className="dialog-body">
            {draftItem.prices.map((price) => (
              <div key={price.id} className="inline-fields">
                <input
                  className="field-input"
                  placeholder={t("priceLabel")}
                  value={price.label}
                  onChange={(changeEvent) =>
                    updateDraftItem({
                      prices: draftItem.prices.map((currentPrice) =>
                        currentPrice.id === price.id ? { ...currentPrice, label: changeEvent.target.value } : currentPrice,
                      ),
                    })
                  }
                />
                <input
                  className="field-input"
                  placeholder={t("amount")}
                  value={price.amount}
                  onChange={(changeEvent) =>
                    updateDraftItem({
                      prices: draftItem.prices.map((currentPrice) =>
                        currentPrice.id === price.id ? { ...currentPrice, amount: changeEvent.target.value } : currentPrice,
                      ),
                    })
                  }
                />
                <button
                  type="button"
                  className="text-button danger"
                  onClick={() =>
                    updateDraftItem({
                      prices: draftItem.prices.filter((currentPrice) => currentPrice.id !== price.id),
                    })
                  }
                >
                  {t("remove")}
                </button>
              </div>
            ))}
            <button
              type="button"
              className="secondary-button"
              onClick={() =>
                updateDraftItem({
                  prices: [...draftItem.prices, { id: createMenuRecordId(), label: "", amount: "" }],
                })
              }
            >
              {t("addPrice")}
            </button>
          </div>
        ) : null}

        {activeTab === "Modifier options" ? (
          <div className="dialog-body">
            <p className="muted-label">
              {t("modifierReplace")}
            </p>
            {modifierGroups.length === 0 ? <p>{t("createModifierFirst")}</p> : null}
            {modifierGroups.map((modifierGroup) => (
              <label key={modifierGroup.id} className="remember-row">
                <input
                  type="checkbox"
                  checked={draftItem.modifierGroupIds.includes(modifierGroup.id)}
                  onChange={() =>
                    updateDraftItem({
                      modifierGroupIds: toggleValue(draftItem.modifierGroupIds, modifierGroup.id),
                    })
                  }
                />
                {modifierGroup.name}
              </label>
            ))}
          </div>
        ) : null}

        {activeTab === "Localize" ? (
          <div className="dialog-body">
            <label className="field-label" htmlFor="localized-name">
              {t("translatedName")}
            </label>
            <input
              id="localized-name"
              className="field-input"
              value={draftItem.localizedName}
              onChange={(changeEvent) => updateDraftItem({ localizedName: changeEvent.target.value })}
            />
            <label className="field-label" htmlFor="localized-description">
              {t("translatedDescription")}
            </label>
            <textarea
              id="localized-description"
              className="field-textarea field-input"
              value={draftItem.localizedDescription}
              onChange={(changeEvent) => updateDraftItem({ localizedDescription: changeEvent.target.value })}
            />
          </div>
        ) : null}

        {formError ? <p className="field-error">{formError}</p> : null}
        <footer className="dialog-footer">
          <button type="button" className="text-button" onClick={onCancel}>
            {t("cancel")}
          </button>
          <button type="button" className="primary-button narrow" onClick={handleSave}>
            {t("save")}
          </button>
        </footer>
      </section>
    </div>
  );
}
