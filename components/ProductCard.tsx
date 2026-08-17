"use client";

import React, { useState, useEffect } from "react";

interface ProductCardProps {
  product: any;
  isOutOfStock: boolean;
  isLowStock: boolean;
  isEditing: boolean;
  toggleEditMode: (id: string) => void;
  updateStockLevel: (id: string, stock: number, reason?: string) => Promise<void>;
  deleteProduct: (id: string) => void; // Direct deletion action
}

export default function ProductCard({
  product,
  isOutOfStock,
  isLowStock,
  isEditing,
  toggleEditMode,
  updateStockLevel,
  deleteProduct,
}: ProductCardProps) {
  // Local temporary input holder state
  const [localStock, setLocalStock] = useState<number>(product.currentStock);

  // Sync back local state if the stock gets modified externally or reset
  useEffect(() => {
    setLocalStock(product.currentStock);
  }, [product.currentStock]);

  const handleDoneClick = () => {
    // Save only the finalized calculation once to Supabase & logs table!
    updateStockLevel(product.id, localStock, "Batch Edit");
    toggleEditMode(product.id);
  };

  return (
    <div
      className={`relative border rounded-xl p-5 bg-brand-surface flex flex-col justify-between transition-all ${
        isOutOfStock
          ? "border-red-200 bg-red-50/10"
          : isLowStock
          ? "border-amber-200 bg-amber-50/10"
          : "border-brand-neutral/40"
      }`}
    >
      {/* Product Info Section */}
      <div className="space-y-1.5 pt-1">
        <div className="flex justify-between items-start gap-2">
          
          {/* --- Remove Button --- */}
          <button
            type="button"
            onClick={() => deleteProduct(product.id)}
            className="absolute -top-2 -left-2 h-6  w-6 bg-white border border-brand-neutral/40 rounded-full font-bold text-xs hover:bg-red-200 hover:scale-110 active:scale-95 transition-all cursor-pointer z-10"
            title="Remove Product"
          >
            ✕
          </button>

          <h3 className="font-bold text-nav-bg text-md line-clamp-1">{product.name}</h3>

          {isOutOfStock ? (
            <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-md bg-red-100 text-red-600 border border-red-200 uppercase tracking-wider">
              Sold Out
            </span>
          ) : isLowStock ? (
            <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-md bg-amber-100 text-amber-700 border border-amber-200 uppercase tracking-wider">
              Low 
            </span>
          ) : (
            <span className="text-[9px] font-bold px-2 py-0.5 rounded-md bg-green-100 text-green-600 border border-green-100 uppercase tracking-wider">
              OK
            </span>
          )}
        </div>

        {product.description && (
          <p className="text-xs mt-4 text-brand-neutral/90 line-clamp-2 leading-relaxed">{product.description}</p>
        )}
        
        <p className="text-xs font-bold text-brand-primary font-sans pt-1">
          Rp {product.price.toLocaleString("id-ID")}
        </p>
      </div>

      {/* Stock Multiplier / Defensive Action Panel */}
      <div className="mt-4 pt-3 border-t border-brand-neutral/5 flex items-center justify-between">
        <div>
          <p className="text-[9px] font-bold text-brand-neutral uppercase tracking-wider">Stock Count</p>
          <p className="text-base font-black text-brand-primary">
             {Math.max(0, product.currentStock)} <span className="text-[10px] font-normal text-brand-neutral/90">toples</span>
          </p>
        </div>

        {isEditing ? (
          <div className="flex items-center gap-2 animate-in fade-in zoom-in-95 duration-100">
            <div className="flex items-center bg-brand-bg/50 p-1 rounded-lg border border-brand-neutral/5">
              {/* Decrement Stepper */}
              <button
                type="button"
                onClick={() => setLocalStock((prev) => Math.max(0, prev - 1))}
                className="h-7 w-7 rounded bg-white border border-brand-neutral/10 flex items-center justify-center font-bold text-xs text-brand-neutral hover:bg-red-50 hover:text-red-600 active:scale-95 transition cursor-pointer"
              >
                -
              </button>

              {/* Secure Temporary Managed Input Field */}
              <input
                type="number"
                min="0"
                value={localStock}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  setLocalStock(isNaN(val) ? 0 : Math.max(0, val));
                }}
                className="w-12 text-center bg-transparent border-none text-xs font-black text-brand-primary focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />

              {/* Increment Stepper */}
              <button
                type="button"
                onClick={() => setLocalStock((prev) => prev + 1)}
                className="h-7 w-7 rounded bg-white border border-brand-neutral/10 flex items-center justify-center font-bold text-xs text-brand-neutral hover:bg-brand-primary/10 hover:text-brand-primary active:scale-95 transition cursor-pointer"
              >
                +
              </button>
            </div>

            <button
              type="button"
              onClick={handleDoneClick}
              className="px-2.5 py-1.5 text-[10px] font-extrabold text-white bg-brand-primary rounded-lg shadow-sm hover:opacity-95 active:scale-95 transition-all cursor-pointer uppercase tracking-wider"
            >
              Done
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => toggleEditMode(product.id)}
            className="px-3 py-1.5 text-[10px] font-bold text-brand-action bg-brand-bg border border-brand-action/20 rounded-lg shadow-sm hover:bg-brand-action/20 transition-all cursor-pointer uppercase tracking-wider"
          >
            Edit Stock
          </button>
        )}
      </div>
    </div>
  );
}