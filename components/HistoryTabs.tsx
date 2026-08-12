import React from "react";

interface HistoryTabsProps {
  activeTab: "orders" | "stock";
  setActiveTab: (tab: "orders" | "stock") => void;
}

export default function HistoryTabs({ activeTab, setActiveTab }: HistoryTabsProps) {
  return (
    <div className="flex border-b border-brand-neutral/10 gap-6">
      <button
        onClick={() => setActiveTab("orders")}
        className={`pb-3 text-sm font-bold tracking-tight transition-all cursor-pointer ${
          activeTab === "orders"
            ? "text-brand-primary border-b-2 border-brand-primary font-black"
            : "text-brand-neutral/50 hover:text-brand-neutral"
        }`}
      >
        Order History
      </button>

      <button
        onClick={() => setActiveTab("stock")}
        className={`pb-3 text-sm font-bold tracking-tight transition-all cursor-pointer ${
          activeTab === "stock"
            ? "text-brand-primary border-b-2 border-brand-primary font-black"
            : "text-brand-neutral/50 hover:text-brand-neutral"
        }`}
      >
        Stock Adjustment Logs
      </button>
    </div>
  );
}