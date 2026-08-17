"use client";

import { useEffect } from "react";
import { useOrderStore } from "@/store/useOrderStore";

export default function AppInitializer({ children }: { children: React.ReactNode }) {
  const syncOfflineData = useOrderStore((state) => state.syncOfflineData);
  const fetchOrders = useOrderStore((state) => state.fetchOrders);
  const fetchProducts = useOrderStore((state) => state.fetchProducts);
  const reevaluateAllOrders = useOrderStore((state) => state.reevaluateAllOrders);

  useEffect(() => {
    // Populate store views instantly from either network edge or local cache storage
    const initializeData = async () => {
      try {
        // If the app boots while already online with a queue left over from a
        // previous offline session, syncOfflineData was previously only ever
        // triggered by the browser's "online" event — so a queue built up
        // last time you were offline would sit untouched until the network
        // dropped and came back again during THIS session. Flushing it here
        // too means anything pending gets synced as soon as the app opens.
        await syncOfflineData();
        await Promise.all([fetchOrders(), fetchProducts()]);
        reevaluateAllOrders();
      } catch (error) {
        console.error("Failed to initialize system orders fetch:", error);
      }
    };

    // Flush offline queue + fetch fresh data on initial app load
    initializeData();

    // Re-sync queue and update state whenever network connectivity returns
    const handleOnline = () => {
      initializeData();
    }

    window.addEventListener("online", handleOnline);

    return () => {
      window.removeEventListener("online", handleOnline);
    };
  }, [syncOfflineData, fetchOrders, fetchProducts, reevaluateAllOrders]);

  return <>{children}</>;
}