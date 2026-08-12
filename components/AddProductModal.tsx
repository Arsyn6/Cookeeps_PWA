"use client";

import React, { useState, useEffect } from "react";
import { useOrderStore } from "@/store/useOrderStore";
import { toast } from "sonner"; // Or import { toast } from "react-hot-toast";

interface AddProductModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function AddProductModal({ isOpen, onClose }: AddProductModalProps) {
  const { fetchProducts } = useOrderStore();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [tag, setTag] = useState<"cookies" | "cake" | "none">("none");
  const [price, setPrice] = useState("");
  const [currentStock, setCurrentStock] = useState("");
  const [lowStockThreshold, setLowStockThreshold] = useState("2");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reset form fields when the modal opens/closes
  useEffect(() => {
    if (!isOpen) {
      setName("");
      setDescription("");
      setTag("none");
      setPrice("");
      setCurrentStock("");
      setLowStockThreshold("2");
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !price || !currentStock) {
      toast.error("Please fill in all required fields.");
      return;
    }

    setIsSubmitting(true);
    
    try {
      const { createClient } = await import("@/utils/supabase/client");
      const supabase = createClient();

      const { error } = await supabase.from("products").insert([
        {
          name,
          description: description || null,
          tag,
          price: parseFloat(price),
          stock: parseInt(currentStock, 10),
          low_stock_threshold: parseInt(lowStockThreshold, 10),
        },
      ]);

      if (error) throw error;

      // 1. Trigger Success Toast
      toast.success(`"${name}" has been added to inventory!`);

      // 2. Refresh Zustand global list state and exit
      await fetchProducts();
      onClose();
    } catch (err: any) {
      console.error("🚨 Failed to insert new pastry item into database:", err);
      
      // 3. Trigger Error Toast
      toast.error(err?.message || "Failed to add new product. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop overlay */}
      <div 
        className="absolute inset-0 bg-nav-bg/40 backdrop-blur-sm transition-opacity" 
        onClick={onClose}
      />

      {/* Modal Card Content Container */}
      <div className="relative w-full max-w-md bg-brand-surface border border-brand-neutral/10 rounded-2xl shadow-xl p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
        <div>
          <h2 className="text-nav-bg text-lg font-bold">Add New Product</h2>
          <hr className="border-brand-neutral/20 my-4" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Name */}
          <div className="space-y-1">
            <label className="text-[12px] font-bold text-brand-neutral uppercase tracking-wider">
              Product Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g., Chocochips Cookies"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-brand-bg border border-brand-neutral/20 rounded-lg focus:outline-none focus:border-brand-primary text-brand-primary transition-colors"
            />
          </div>

          {/* Description */}
          <div className="space-y-1">
            <label className="text-[12px] font-bold text-brand-neutral uppercase tracking-wider">
              Description
            </label>
            <textarea
              placeholder="Flavor notes, baker notes, allergen notices..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 text-sm bg-brand-bg border border-brand-neutral/20 rounded-lg focus:outline-none focus:border-brand-primary text-brand-primary transition-colors resize-none"
            />
          </div>

          {/* Category Selection Tag */}
          <div className="space-y-1">
            <label className="text-[12px] font-bold text-brand-neutral uppercase tracking-wider">
              Category Tag
            </label>
            <select
              value={tag}
              onChange={(e) => setTag(e.target.value as any)}
              className="w-full px-3 py-2 text-sm bg-brand-bg border border-brand-neutral/20 rounded-lg focus:outline-none focus:border-brand-primary text-brand-primary cursor-pointer"
            >
              <option value="cookies">Cookies</option>
              <option value="cake">Cakes</option>
              <option value="none">Others</option>
            </select>
          </div>

          {/* Pricing Field */}
          <div className="space-y-1">
            <label className="text-[12px] font-bold text-brand-neutral uppercase tracking-wider">Price (Rupiah) *</label>
            <input
              type="number"
              required
              min="0"
              placeholder="e.g., 85000"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-brand-bg border border-brand-neutral/20 rounded-lg focus:outline-none focus:border-brand-primary text-brand-primary font-mono"
            />
          </div>

          {/* Stocks and Alert Threshold Dual Flex Block */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[12px] font-bold text-brand-neutral uppercase tracking-wider">Initial Stock *</label>
              <input
                type="number"
                required
                min="0"
                placeholder="0"
                value={currentStock}
                onChange={(e) => setCurrentStock(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-brand-bg border border-brand-neutral/20 rounded-lg focus:outline-none focus:border-brand-primary text-brand-primary font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[12px] font-bold text-brand-neutral uppercase tracking-wider">Low Stock Warning</label>
              <input
                type="number"
                required
                min="0"
                placeholder="2"
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-brand-bg border border-brand-neutral/20 rounded-lg focus:outline-none focus:border-brand-primary text-brand-primary font-mono"
              />
            </div>
          </div>

          {/* Form Actions Footer Navigation Buttons */}
          <div className="flex items-center justify-end gap-2 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-bold text-brand-neutral bg-transparent rounded-lg hover:bg-brand-neutral/20 disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-bold text-white bg-brand-primary rounded-lg hover:opacity-80 disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? "Creating..." : "Save Product"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}