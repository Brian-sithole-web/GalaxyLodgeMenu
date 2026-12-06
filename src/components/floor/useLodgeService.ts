"use client";

import { useCallback, useEffect, useState } from "react";
import { lodgeServiceStorageKey, readLodgeService, writeLodgeService, type LodgeService } from "@/lib/lodgeService";

/**
 * Hook in src/components/floor.
 * Loads the shared floor and order book after the page is in the browser,
 * then saves every change so Table Management and Food orders stay on the same record.
 */
export function useLodgeService() {
  const [lodgeService, setLodgeService] = useState<LodgeService | null>(null);

  useEffect(() => {
    setLodgeService(readLodgeService());

    /** Event handler. Reloads the shared record when another tab, such as the guest menu, writes an order. */
    function refreshFromStorage(storageEvent: StorageEvent) {
      if (storageEvent.key === lodgeServiceStorageKey) {
        setLodgeService(readLodgeService());
      }
    }

    window.addEventListener("storage", refreshFromStorage);
    return () => window.removeEventListener("storage", refreshFromStorage);
  }, []);

  const saveLodgeService = useCallback((nextService: LodgeService) => {
    writeLodgeService(nextService);
    setLodgeService(nextService);
  }, []);

  return { lodgeService, saveLodgeService };
}
