"use client";

import { useState, useMemo, useEffect } from "react";
import { useOrderStore } from "@/store/useOrderStore";

export function useOrdersPage() {
  // Connect to live persistent Zustand store
  const orders = useOrderStore((state) => state.orders);
  const products = useOrderStore((state) => state.products);
  const fetchOrders = useOrderStore((state) => state.fetchOrders);
  const fetchProducts = useOrderStore((state) => state.fetchProducts);

  // Filtering and Sorting state
  const [searchTerm, setSearchTerm] = useState("");
  const [paymentFilter, setPaymentFilter] = useState<"All" | "Paid" | "Unpaid">("All");
  const [sortBy, setSortBy] = useState<"name-asc" | "name-desc" | "date-asc" | "date-desc">("date-asc");

  // Initial data fetch
  useEffect(() => {
    fetchOrders();
    fetchProducts();
  }, [fetchOrders, fetchProducts]);

  // Exclude Canceled and Done orders from active tracking
  const activeOrders = useMemo(
    () => orders.filter((o) => o.order_status !== "Canceled" && o.order_status !== "Done"),
    [orders]
  );

  // Filter and sort active orders
  // React useMemo handles live client state caching from Zustand arrays
  const filteredOrders = useMemo(() => {
    return activeOrders
      .filter((order) => {
        const matchesSearch = order.customer_name.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesPayment = paymentFilter === "All" || order.payment_status === paymentFilter;
        return matchesSearch && matchesPayment;
      })
      .sort((a, b) => {
        if (sortBy === "name-asc") return a.customer_name.localeCompare(b.customer_name);
        if (sortBy === "name-desc") return b.customer_name.localeCompare(a.customer_name);
        if (sortBy === "date-asc" || sortBy === "date-desc") {
          const aTime = a.due_date ? new Date(a.due_date).getTime() : NaN;
          const bTime = b.due_date ? new Date(b.due_date).getTime() : NaN;
          if (Number.isNaN(aTime) && Number.isNaN(bTime)) return 0;
          if (Number.isNaN(aTime)) return 1;
          if (Number.isNaN(bTime)) return -1;
          return sortBy === "date-asc" ? aTime - bTime : bTime - aTime;
        }
        return 0;
      });
  }, [activeOrders, searchTerm, paymentFilter, sortBy]);

  return {
    products,
    searchTerm,
    setSearchTerm,
    paymentFilter,
    setPaymentFilter,
    sortBy,
    setSortBy,
    filteredOrders,
  };
}