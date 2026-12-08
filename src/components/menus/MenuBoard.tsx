"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { ModifierEditor } from "@/components/menus/ModifierEditor";
import {
  duplicateLodgeMenu,
  menuCatalogChangedEvent,
  readMenuCatalog,
  writeMenuCatalog,
  createMenuRecordId,
  importDishesFromCsv,
  type LodgeMenu,
  type MenuCatalog,
} from "@/lib/menuCatalog";
import { loadSharedCatalog } from "@/lib/lodgeSync";

type MenuBoardTab = "menus" | "modifiers" | "archive";

const menuTabs = [
  { id: "menus", labelKey: "menusTab", icon: "menus" },
  { id: "modifiers", labelKey: "modifiersTab", icon: "modifiers" },
  { id: "archive", labelKey: "archiveTab", icon: "archive" },
] as const;

const rowsPerPageChoices = [10, 25, 50];

/**
 * Client screen in src/components/menus.
 * The Menus area: connected menu tiles, modifier groups, and the archive.
 * A linked menu shows the Connected mark and the hint opens Store settings.
 */
export function MenuBoard() {
  const { t } = useLanguage();
  const [catalog, setCatalog] = useState<MenuCatalog | null>(null);
  const [activeTab, setActiveTab] = useState<MenuBoardTab>("menus");
  const [creatingMenu, setCreatingMenu] = useState(false);
  const [editingMenu, setEditingMenu] = useState<LodgeMenu | null>(null);
  const [menuName, setMenuName] = useState("");
  const [menuDescription, setMenuDescription] = useState("");
  const [openActionMenuId, setOpenActionMenuId] = useState("");
  const [formError, setFormError] = useState("");
  const [importMessage, setImportMessage] = useState("");
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [pageIndex, setPageIndex] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function loadCatalog() {
      const sharedCatalog = await loadSharedCatalog();
      if (!cancelled) {
        setCatalog(sharedCatalog ?? readMenuCatalog());
      }
    }
    void loadCatalog();
    window.addEventListener(menuCatalogChangedEvent, loadCatalog);
    return () => {
      cancelled = true;
      window.removeEventListener(menuCatalogChangedEvent, loadCatalog);
    };
  }, []);

  function saveCatalog(nextCatalog: MenuCatalog) {
    writeMenuCatalog(nextCatalog);
    setCatalog(nextCatalog);
  }

  /** Event handler. Creates a menu from a name and description. */
  function handleCreateMenu() {
    if (!menuName.trim() || !catalog) {
      setFormError(t("enterMenuName"));
      return;
    }
    const lodgeMenu: LodgeMenu = {
      id: createMenuRecordId(),
      name: menuName.trim(),
      description: menuDescription.trim(),
      linkedStoreName: "",
      categories: [],
      modifierGroups: [],
    };
    saveCatalog({ ...catalog, menus: [lodgeMenu, ...catalog.menus] });
    setCreatingMenu(false);
    setMenuName("");
    setMenuDescription("");
    setFormError("");
  }

  /** Event handler. Updates the name and description of an existing menu. */
  function handleSaveMenuDetails() {
    if (!catalog || !editingMenu || !menuName.trim()) {
      setFormError(t("enterMenuName"));
      return;
    }
    saveCatalog({
      ...catalog,
      menus: catalog.menus.map((menu) =>
        menu.id === editingMenu.id
          ? { ...menu, name: menuName.trim(), description: menuDescription.trim() }
          : menu,
      ),
    });
    setEditingMenu(null);
    setFormError("");
  }

  /** Event handler. Copies a menu into a new card. */
  function handleDuplicate(menu: LodgeMenu) {
    if (!catalog) {
      return;
    }
    saveCatalog({ ...catalog, menus: [duplicateLodgeMenu(menu), ...catalog.menus] });
    setOpenActionMenuId("");
  }

  /** Event handler. Moves a menu into the archive. */
  function handleArchive(menu: LodgeMenu) {
    if (!catalog) {
      return;
    }
    saveCatalog({
      menus: catalog.menus.filter((currentMenu) => currentMenu.id !== menu.id),
      archivedMenus: [menu, ...catalog.archivedMenus],
    });
    setOpenActionMenuId("");
  }

  /** Event handler. Puts an archived menu back on the menu list. */
  function handleRestore(menu: LodgeMenu) {
    if (!catalog) {
      return;
    }
    saveCatalog({
      menus: [menu, ...catalog.menus],
      archivedMenus: catalog.archivedMenus.filter((currentMenu) => currentMenu.id !== menu.id),
    });
  }

  /** Event handler. Opens the blank menu dialog from Add New or the plus tile. */
  function openCreateMenu() {
    setCreatingMenu(true);
    setMenuName("");
    setMenuDescription("");
    setFormError("");
  }

  function openEdit(menu: LodgeMenu) {
    setEditingMenu(menu);
    setMenuName(menu.name);
    setMenuDescription(menu.description);
    setOpenActionMenuId("");
    setFormError("");
  }

  if (!catalog) {
    return <section className="admin-panel" />;
  }

  const menuCount = catalog.menus.length;
  const pageCount = Math.max(1, Math.ceil(menuCount / rowsPerPage));
  const safePageIndex = Math.min(pageIndex, pageCount - 1);
  const pageStart = safePageIndex * rowsPerPage;
  const visibleMenus = catalog.menus.slice(pageStart, pageStart + rowsPerPage);
  const rangeStart = menuCount === 0 ? 0 : pageStart + 1;
  const rangeEnd = Math.min(menuCount, pageStart + rowsPerPage);

  return (
    <section className="menu-workspace menu-board">
      <header className="menu-board-tabs">
        <Link className="menu-board-back" href="/portal" aria-label={t("back")}>
          <ChevronIcon />
        </Link>
        <div className="menu-board-tablist" role="tablist">
          {menuTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={activeTab === tab.id ? "menu-board-tab active" : "menu-board-tab"}
              onClick={() => setActiveTab(tab.id)}
            >
              <MenuTabIcon name={tab.icon} />
              {t(tab.labelKey)}
            </button>
          ))}
        </div>
      </header>

      <div className="menu-board-body">
      {activeTab === "menus" ? (
        <>
          <div className="menu-board-toolbar">
            <button type="button" className="menu-add-button" onClick={openCreateMenu}>
              {t("addNew")}
            </button>
            <Link className="menu-connect-hint" href="/portal/stores">
              <InfoIcon />
              {t("connectFavoriteMenu")}
            </Link>
          </div>
          <div className="menu-tile-grid">
            {visibleMenus.map((menu) => (
              <article key={menu.id} className="menu-tile">
                <div className="menu-tile-actions">
                  <button
                    type="button"
                    className="menu-tile-more"
                    aria-label={t("actionsFor", { name: menu.name })}
                    onClick={() => setOpenActionMenuId(openActionMenuId === menu.id ? "" : menu.id)}
                  >
                    ⋮
                  </button>
                  {openActionMenuId === menu.id ? (
                    <div className="action-menu">
                      <button type="button" onClick={() => openEdit(menu)}>
                        {t("edit")}
                      </button>
                      <button type="button" onClick={() => handleDuplicate(menu)}>
                        {t("duplicate")}
                      </button>
                      <button type="button" onClick={() => handleArchive(menu)}>
                        {t("delete")}
                      </button>
                    </div>
                  ) : null}
                </div>
                <Link className="menu-tile-body" href={`/portal/menus/${menu.id}/menu-editor`}>
                  <ClocheIcon />
                  <span className="menu-tile-copy">
                    <span className="menu-tile-name">{menu.name}</span>
                    {menu.linkedStoreName ? <span className="menu-connected">{t("connectedLabel")}</span> : null}
                  </span>
                </Link>
              </article>
            ))}
            <button type="button" className="menu-tile-add" aria-label={t("addNew")} onClick={openCreateMenu}>
              <span className="menu-tile-add-mark" aria-hidden="true">
                +
              </span>
            </button>
          </div>
          <footer className="menu-board-footer">
            <label className="menu-page-size">
              {t("rowsPerPage")}
              <select
                value={rowsPerPage}
                onChange={(changeEvent) => {
                  setRowsPerPage(Number(changeEvent.target.value));
                  setPageIndex(0);
                }}
              >
                {rowsPerPageChoices.map((choice) => (
                  <option key={choice} value={choice}>
                    {choice}
                  </option>
                ))}
              </select>
            </label>
            <p className="menu-page-range">{t("pageRange", { start: rangeStart, end: rangeEnd, total: menuCount })}</p>
          </footer>
        </>
      ) : null}

      {activeTab === "modifiers" ? (
        <div className="stack-gap">
          {catalog.menus.map((menu) => (
            <section key={menu.id} className="admin-panel">
              <h2>{menu.name}</h2>
              <ModifierEditor
                menu={menu}
                onMenuChange={(updatedMenu) =>
                  saveCatalog({
                    ...catalog,
                    menus: catalog.menus.map((currentMenu) =>
                      currentMenu.id === updatedMenu.id ? updatedMenu : currentMenu,
                    ),
                  })
                }
              />
            </section>
          ))}
        </div>
      ) : null}

      {activeTab === "archive" ? (
        <div className="menu-card-grid">
          {catalog.archivedMenus.length === 0 ? <p className="muted-label">{t("noArchived")}</p> : null}
          {catalog.archivedMenus.map((menu) => (
            <article key={menu.id} className="menu-summary-card">
              <h2>{menu.name}</h2>
              <p>{menu.description}</p>
              <button type="button" className="secondary-button" onClick={() => handleRestore(menu)}>
                {t("restore")}
              </button>
            </article>
          ))}
        </div>
      ) : null}
      </div>

      {creatingMenu || editingMenu ? (
        <div className="dialog-backdrop" role="presentation">
          <section className="dialog-card" role="dialog" aria-labelledby="menu-dialog-title">
            <header className="dialog-header">
              <h2 id="menu-dialog-title">{editingMenu ? t("editMenu") : t("startFromScratch")}</h2>
            </header>
            <div className="dialog-body">
              {!editingMenu ? (
                <label className="field-label">
                  {t("importExcel")}
                  <input
                    className="field-input"
                    type="file"
                    accept=".csv,text/csv"
                    onChange={(changeEvent) => {
                      const file = changeEvent.target.files?.[0];
                      if (!file || !catalog) {
                        return;
                      }
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result !== "string") {
                          setImportMessage(t("importFailed"));
                          return;
                        }
                        const imported = importDishesFromCsv(catalog, reader.result);
                        if ("error" in imported) {
                          setImportMessage(t("importFailed"));
                          return;
                        }
                        saveCatalog(imported.catalog);
                        setImportMessage(t("importDone", { count: imported.count }));
                        setCreatingMenu(false);
                      };
                      reader.readAsText(file);
                    }}
                  />
                  <p className="muted-label">{t("importExcelHint")}</p>
                  {importMessage ? <p className="status-message">{importMessage}</p> : null}
                </label>
              ) : null}
              <label className="field-label" htmlFor="menu-name">
                {t("menuName")} <span className="required-mark">*</span>
              </label>
              <input
                id="menu-name"
                className="field-input"
                value={menuName}
                onChange={(changeEvent) => setMenuName(changeEvent.target.value)}
              />
              <label className="field-label" htmlFor="menu-description">
                {t("description")}
              </label>
              <textarea
                id="menu-description"
                className="field-input field-textarea"
                value={menuDescription}
                onChange={(changeEvent) => setMenuDescription(changeEvent.target.value)}
              />
              {formError ? <p className="field-error">{formError}</p> : null}
            </div>
            <footer className="dialog-footer">
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setCreatingMenu(false);
                  setEditingMenu(null);
                }}
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                className="primary-button narrow"
                onClick={editingMenu ? handleSaveMenuDetails : handleCreateMenu}
              >
                {t("save")}
              </button>
            </footer>
          </section>
        </div>
      ) : null}
    </section>
  );
}

function ChevronIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M14.5 6.5 9 12l5.5 5.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 11v5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="12" cy="8" r="0.9" fill="currentColor" />
    </svg>
  );
}

function ClocheIcon() {
  return (
    <svg className="menu-cloche" viewBox="0 0 88 72" aria-hidden="true">
      <rect x="8" y="8" width="28" height="36" rx="3" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <path d="M14 18h16M14 26h16M14 34h10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M46 40c0-12 8-20 18-20s18 8 18 20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M40 40h48" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M44 46h40" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="64" cy="18" r="2" fill="currentColor" />
    </svg>
  );
}

type MenuTabIconProps = {
  name: "menus" | "modifiers" | "archive";
};

/** Presentational icon for the Menus, Modifiers, and Archive tabs. */
function MenuTabIcon({ name }: MenuTabIconProps) {
  if (name === "modifiers") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="4" y="4" width="7" height="7" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <rect x="13" y="4" width="7" height="7" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <rect x="4" y="13" width="7" height="7" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <rect x="13" y="13" width="7" height="7" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.7" />
      </svg>
    );
  }

  if (name === "archive") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 8h14v11H5z" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <path d="M4 5h16v3H4z" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <path d="M10 12h4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 3v7M6 3v4.5M10 3v4.5M8 10v11" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M15 3c1.4 2.2 1.6 4.4.8 6.2L15 14v7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
