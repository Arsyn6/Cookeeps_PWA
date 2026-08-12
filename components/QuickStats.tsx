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
    <section className="grid grid-cols-2 sm:grid-cols-4 gap-4 w-full">
      <StatusCard
        title="Total Orders"
        value={stats.total}
        subtext="All active streams"
      />
      <StatusCard
        title="Unpaid Orders"
        value={stats.unpaid}
        subtext="Payment pending"
      />
      <StatusCard
        title="Ready Orders"
        value={stats.ready}
        subtext="Waiting for pickup"
      />
      <StatusCard
        title="Low on Stock"
        value={lowStockCount}
        subtext="Restock right away"
      />
    </section>
  );
}