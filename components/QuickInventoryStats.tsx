"use client";

import React, { useEffect } from "react";
import { useOrderStore } from "@/store/useOrderStore";

export default function QuickInventoryStats() {
  const { fetchProducts, getQuickStats } = useOrderStore();
  const { totalStock, lowStockItemsCount, outOfStockCount } = getQuickStats();

  // Keep inventory fresh by pulling from Supabase on load mount
  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full">
      
      {/* Metric Box 1: Total Units */}
      <div className="bg-brand-surface border border-brand-neutral/10 p-5 rounded-2xl shadow-sm flex flex-col justify-between">
        <div>
          <p className="text-xs font-bold text-brand-neutral/40 uppercase tracking-wider">Total Available Stock</p>
          <p className="text-2xl font-black font-data text-brand-primary mt-1">
            {totalStock} <span className="text-xs font-normal text-brand-neutral/60">Toples</span>
          </p>
        </div>
        <p className="text-[10px] text-brand-neutral/50 mt-3">Sum of all display showcase cake & cookies</p>
      </div>

      {/* Metric Box 2: Running Low Alerts */}
      <div className={`p-5 rounded-2xl border shadow-sm flex flex-col justify-between transition-all duration-300 ${
        lowStockItemsCount > 0 
          ? "bg-amber-50/40 border-amber-300 shadow-amber-100/20" 
          : "bg-brand-surface border-brand-neutral/10"
      }`}>
        <div>
          <p className="text-xs font-bold text-brand-neutral/40 uppercase tracking-wider">Low Stock Alerts</p>
          <p className={`text-2xl font-black font-data mt-1 ${lowStockItemsCount > 0 ? "text-amber-600" : "text-brand-primary"}`}>
            {lowStockItemsCount} <span className="text-xs font-normal text-brand-neutral/60">SKUs</span>
          </p>
        </div>
        <p className="text-[10px] text-brand-neutral/50 mt-3">
          {lowStockItemsCount > 0 ? "⚠️ Items have hit your threshold of 2!" : "All items have a healthy supply"}
        </p>
      </div>

      {/* Metric Box 3: Empty Shelves (Sold Out) */}
      <div className={`p-5 rounded-2xl border shadow-sm flex flex-col justify-between transition-all duration-300 ${
        outOfStockCount > 0 
          ? "bg-red-50/40 border-red-300 shadow-red-100/20" 
          : "bg-brand-surface border-brand-neutral/10"
      }`}>
        <div>
          <p className="text-xs font-bold text-brand-neutral/40 uppercase tracking-wider">Sold Out Items</p>
          <p className={`text-2xl font-black font-data mt-1 ${outOfStockCount > 0 ? "text-red-600 font-black" : "text-brand-primary"}`}>
            {outOfStockCount} <span className="text-xs font-normal text-brand-neutral/60">lines</span>
          </p>
        </div>
        <p className="text-[10px] text-brand-neutral/50 mt-3">
          {outOfStockCount > 0 ? "❌ High priority! Stock is completely empty" : "No baking lines are currently empty"}
        </p>
      </div>

    </div>
  );
}