"use client";

import React, { useMemo } from "react";
import StatusCard from "@/components/StatusCard";
import { useOrderStore } from "@/store/useOrderStore";

export default function QuickStats() {
  const orders = useOrderStore((state) => state.orders);
  const products = useOrderStore((state) => state.products);

  // Filter active orders only
  const activeOrders = useMemo(
    () => orders.filter((o) => o.order_status !== "Canceled" && o.order_status !== "Done"),
    [orders]
  );

  // Derive counts in a single pass
  const stats = useMemo(() => {
    let unpaid = 0;
    let ready = 0;
    for (const o of activeOrders) {
      if (o.payment_status === "Unpaid") unpaid++;
      if (o.order_status === "Ready" && o.payment_status === "Paid") ready++;
    }
    return { total: activeOrders.length, unpaid, ready };
  }, [activeOrders]);

  const lowStockCount = useMemo(
    () => products.filter((p) => p.currentStock <= 2).length,
    [products]
  );

  return (
    <div className="gap-4 justify-between w-full">
      
    <p className= "mb-4 ml-4 text-lg font-bold text-brand-primary text-shadow-sm shadow-brand-surface w-full"></p>
    <section className="grid grid-cols-2 sm:grid-cols-4 gap-4 w-full">
      <StatusCard
        title="Total Orders"
        value={stats.total}
        // All active streams
      />
      <StatusCard
        title="Unpaid Orders"
        value={stats.unpaid}
        // Payment pending
      />
      <StatusCard
        title="Ready Orders"
        value={stats.ready}
        // Waiting for pickup
      />
      <StatusCard
        title="Low on Stock"
        value={lowStockCount}
        // Restock right away
      />
    </section>
    </div>
  );
}