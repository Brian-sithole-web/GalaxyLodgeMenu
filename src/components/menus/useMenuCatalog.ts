"use client";

import { useEffect, useState } from "react";
import {
  menuCatalogChangedEvent,
  menuCatalogStorageKey,
  readMenuCatalog,
  type MenuCatalog,
} from "@/lib/menuCatalog";
import { loadSharedCatalog, publishSharedCatalog } from "@/lib/lodgeSync";

const migratedCatalogKey = "galaxylodge-catalog-migrated";

/**
 * Hook in src/components/menus.
 * Loads the shared menu from the server, then reloads it when staff save a dish.
 */
export function useMenuCatalog(): MenuCatalog | null {
  const [menuCatalog, setMenuCatalog] = useState<MenuCatalog | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadCatalog() {
      const sharedCatalog = await loadSharedCatalog();
      if (cancelled) {
        return;
      }
      if (!sharedCatalog) {
        setMenuCatalog(readMenuCatalog());
        return;
      }
      const migratedCatalog = await migrateLocalCatalog(sharedCatalog);
      if (!cancelled) {
        setMenuCatalog(migratedCatalog ?? sharedCatalog);
      }
    }

    void loadCatalog();
    const timer = window.setInterval(() => {
      void loadCatalog();
    }, 4000);
    window.addEventListener(menuCatalogChangedEvent, loadCatalog);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener(menuCatalogChangedEvent, loadCatalog);
    };
  }, []);

  return menuCatalog;
}

async function migrateLocalCatalog(serverCatalog: MenuCatalog): Promise<MenuCatalog | null> {
  if (window.localStorage.getItem(migratedCatalogKey)) {
    return null;
  }
  window.localStorage.setItem(migratedCatalogKey, "1");
  const localRaw = window.localStorage.getItem(menuCatalogStorageKey);
  if (!localRaw) {
    return null;
  }
  try {
    const localCatalog = JSON.parse(localRaw) as MenuCatalog;
    const serverIds = new Set(serverCatalog.menus.map((menu) => menu.id));
    const localHasExtraMenu = localCatalog.menus?.some((menu) => !serverIds.has(menu.id));
    if (!localHasExtraMenu) {
      return null;
    }
    const published = await publishSharedCatalog(localCatalog);
    return published ? localCatalog : null;
  } catch {
    return null;
  }
}
