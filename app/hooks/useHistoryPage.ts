import { useState, useEffect, useMemo } from "react";
import { useOrderStore } from "@/store/useOrderStore";
import { createClient } from "@/utils/supabase/client";

export interface StockLogItem {
  id: string;
  old_stock: number;
  new_stock: number;
  change_amount: number;
  reason: string;
  created_at: string;
  products: {
    name: string;
  } | { name: string }[] | null;
}

export function useHistoryPage() {
  const orders = useOrderStore((state) => state.orders);
  const fetchOrders = useOrderStore((state) => state.fetchOrders);

  const [activeTab, setActiveTab] = useState<"orders" | "stock">("orders");
  const [stockLogs, setStockLogs] = useState<StockLogItem[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    if (activeTab !== "stock") return;

    const getLogs = async () => {
      setIsLoadingLogs(true);
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("stock_logs")
          .select(`
            id, old_stock, new_stock, change_amount, reason, created_at,
            products ( name )
          `)
          .order("created_at", { ascending: false });

        if (error) throw error;
        setStockLogs((data as unknown as StockLogItem[]) || []);
      } catch (err) {
        console.error("🚨 Failed to load stock audit files:", err);
      } finally {
        setIsLoadingLogs(false);
      }
    };

    getLogs();
  }, [activeTab]);

  const historicalOrders = useMemo(() => {
    return orders
      .filter((o) => o.order_status === "Done" || o.order_status === "Canceled")
      .sort((a, b) => {
        const timeB = b.due_date ? new Date(b.due_date).getTime() : 0;
        const timeA = a.due_date ? new Date(a.due_date).getTime() : 0;
        return timeB - timeA;
      });
  }, [orders]);

  return {
    activeTab,
    setActiveTab,
    stockLogs,
    isLoadingLogs,
    historicalOrders,
  };
}