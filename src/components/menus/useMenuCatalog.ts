"use client";

import { useEffect, useState } from "react";
import {
  menuCatalogChangedEvent,
  menuCatalogStorageKey,
  readMenuCatalog,
  type MenuCatalog,
} from "@/lib/menuCatalog";

/**
 * Hook in src/components/menus.
 * Loads the menu catalog after mount and reloads it when the admin saves a dish,
 * a price, or a description, including from another browser tab.
 */
export function useMenuCatalog(): MenuCatalog | null {
  const [menuCatalog, setMenuCatalog] = useState<MenuCatalog | null>(null);

  useEffect(() => {
    function loadCatalog() {
      setMenuCatalog(readMenuCatalog());
    }

    function loadCatalogFromStorage(storageEvent: StorageEvent) {
      if (storageEvent.key === menuCatalogStorageKey) {
        loadCatalog();
      }
    }

    loadCatalog();
    window.addEventListener(menuCatalogChangedEvent, loadCatalog);
    window.addEventListener("storage", loadCatalogFromStorage);
    return () => {
      window.removeEventListener(menuCatalogChangedEvent, loadCatalog);
      window.removeEventListener("storage", loadCatalogFromStorage);
    };
  }, []);

  return menuCatalog;
}
