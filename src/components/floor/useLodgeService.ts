"use client";

import { useCallback, useEffect, useState } from "react";
import { lodgeServiceStorageKey, readLodgeService, writeLodgeService, type LodgeService } from "@/lib/lodgeService";
import { loadSharedLodge, lodgeSaveIsRunning, publishSharedLodge, rememberSharedTables } from "@/lib/lodgeSync";

const migratedBookKey = "galaxylodge-book-migrated";

/**
 * Hook in src/components/floor.
 * Loads the shared floor from the server so the guest phone and the kitchen
 * see the same invoices, then keeps polling while the page is open.
 */
export function useLodgeService() {
  const [lodgeService, setLodgeService] = useState<LodgeService | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadSharedBook() {
      if (lodgeSaveIsRunning()) {
        return;
      }
      const staffResponse = await fetch("/api/lodge");
      if (cancelled) {
        return;
      }
      if (staffResponse.ok) {
        const body = (await staffResponse.json()) as { lodge: LodgeService };
        rememberSharedTables(body.lodge.tables.map((diningTable) => diningTable.id));
        const migratedLodge = await migrateLocalBook(body.lodge);
        if (!cancelled) {
          setLodgeService(migratedLodge ?? body.lodge);
        }
        return;
      }

      const guestLodge = await loadSharedLodge();
      if (!cancelled && guestLodge) {
        setLodgeService(guestLodge);
      }
    }

    void loadSharedBook();
    const timer = window.setInterval(() => {
      void loadSharedBook();
    }, 4000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  const saveLodgeService = useCallback((nextService: LodgeService) => {
    writeLodgeService(nextService);
    setLodgeService(readLodgeService());
  }, []);

  const replaceLodgeService = useCallback((nextService: LodgeService) => {
    window.localStorage.setItem(lodgeServiceStorageKey, JSON.stringify(nextService));
    setLodgeService(nextService);
  }, []);

  return { lodgeService, saveLodgeService, replaceLodgeService };
}

/** Helper. Uploads invoices that existed only in this browser before the shared book. */
async function migrateLocalBook(serverLodge: LodgeService): Promise<LodgeService | null> {
  if (window.localStorage.getItem(migratedBookKey)) {
    return null;
  }
  window.localStorage.setItem(migratedBookKey, "1");
  const localRaw = window.localStorage.getItem(lodgeServiceStorageKey);
  if (!localRaw) {
    return null;
  }
  try {
    const localLodge = JSON.parse(localRaw) as LodgeService;
    const serverOrderIds = new Set(serverLodge.orders.map((foodOrder) => foodOrder.id));
    const extraOrders = (localLodge.orders ?? []).filter((foodOrder) => foodOrder?.id && !serverOrderIds.has(foodOrder.id));
    if (extraOrders.length === 0) {
      return null;
    }
    return await publishSharedLodge({
      ...serverLodge,
      orders: [...serverLodge.orders, ...extraOrders],
    });
  } catch {
    return null;
  }
}
