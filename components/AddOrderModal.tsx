"use client";

import React, { useState, useEffect } from "react";
import { useOrderStore } from "@/store/useOrderStore";
import { toast } from "sonner";

interface AddOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  availableProducts: Array<{ id: string; name: string; price: number; stock: number }>;
}

type OrderItemForm = {
  product_id: string;
  quantity: number | string; // Allow string for input binding, will be converted to number on submit
  price_at_sale: number;
  name: string;
};

const sanitizeIndonesianPhone = (input: string): string => {
  if (input === "") return "";
  let cleaned = input.replace(/\D/g, "");
  if (cleaned.startsWith("0")) {
    cleaned = "62" + cleaned.substring(1);
  }
  return cleaned;
};

export default function AddOrderModal({ isOpen, onClose, availableProducts }: AddOrderModalProps) {
  // Zustand Store Actions & States
  const createOrder = useOrderStore((state) => state.createOrder);
  const updateOrderFields = useOrderStore((state) => state.updateOrderFields);
  const editingOrder = useOrderStore((state) => state.editingOrder);

  // Form State Fields
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("62"); 
  const [dueDate, setDueDate] = useState("");
  const [extraNotes, setExtraNotes] = useState("");
  const [selectedItems, setSelectedItems] = useState<OrderItemForm[]>([]);

  // Calculator. Compiles the total on every item array mutation
  const orderTotal = selectedItems.reduce((sum, item) => {
    return sum + (item.price_at_sale * Number(item.quantity) || 0);
  }, 0);


  // Detects if editing or creating an order when opened
  useEffect(() => {
    if (isOpen) {
      if (editingOrder) {
        // Edit Mode
        setCustomerName(editingOrder.customer_name);
        setCustomerPhone(sanitizeIndonesianPhone(editingOrder.customer_phone) || "62");
        setExtraNotes(editingOrder.extra_notes || "");
        
        // Convert ISO/UTC date back to local input format (YYYY-MM-DDTHH:MM)
        if (editingOrder.due_date) {
          const localDate = new Date(editingOrder.due_date);
          const tzOffset = localDate.getTimezoneOffset() * 60000;
          const localISOTime = new Date(localDate.getTime() - tzOffset).toISOString().slice(0, 16);
          setDueDate(localISOTime);
        } else {
          setDueDate(""); // Ensure it starts blank if nullable in DB
        }

        // Read from .items since that matches the submit payload structure
        const dbItems = editingOrder.items || [];
        setSelectedItems(
          dbItems.map((item: any) => {
            // Fallback: If the database item doesn't explicitly have a name string,
            // look it up dynamically from availableProducts to keep the UI beautiful
            const matchedProd = availableProducts.find(p => p.id === item.product_id);
            return {
              product_id: item.product_id,
              quantity: item.quantity || 1,
              price_at_sale: item.price_at_sale || 0,
              name: item.name || (matchedProd ? matchedProd.name : ""),
            };
          })
        );
  
      } else {
        // Add Mode: Clear form fields
        setCustomerName("");
        setCustomerPhone("62");
        setDueDate("");
        setExtraNotes("");
        setSelectedItems([]);
      }
    }
  }, [isOpen, editingOrder, availableProducts]);

  if (!isOpen) return null;

  // Mutator handler
  const handleAddItemRow = () => {
    if (availableProducts.length === 0) return;
    const currentSelectedIds = selectedItems.map(item => item.product_id);
    const nextAvailableProduct = availableProducts.find(p => !currentSelectedIds.includes(p.id)) || availableProducts[0];
    
    setSelectedItems([
      ...selectedItems,
      {
        product_id: nextAvailableProduct.id,
        quantity: 1,
        price_at_sale: nextAvailableProduct.price,
        name: nextAvailableProduct.name,
      },
    ]);
  };

  const handleItemChange = (index: number, field: "product_id" | "quantity", value: string | number) => {
    const updated = selectedItems.map((item, i) => {
      // If this isn't the item to change, leave it alone
      if (i !== index) return item;

      // If there's change to the product, update the ID, price, and name
      if (field === "product_id") {
        const prod = availableProducts.find((p) => p.id === value);
        return {
          ...item,
          product_id: value as string,
          price_at_sale: prod ? prod.price : 0,
          name: prod ? prod.name : "",
        };
      } 
    
      // Otherwise, change the quantity
      return {
        ...item,
        quantity: value === "" ? "" : Math.max(0, Number(value)), // Prevents 0 or negative quantities
      };
    });

    setSelectedItems(updated);
  };

  const handleRemoveItemRow = (index: number) => {
    setSelectedItems(selectedItems.filter((_, i) => i !== index));
  };
// submit handler
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    // Always make sure the number is sanitized before evaluating the regex
    const sanitizedPhone = sanitizeIndonesianPhone(customerPhone);
    const phoneRegex = /^62[0-9]+$/;
    if (!phoneRegex.test(sanitizedPhone)) {
      alert("Phone number must with country code numbers (Example: 628123456789)");
      return;
    }

    if (selectedItems.length === 0) {
      alert("Pick at least one item for the order.");
      return;
    }
    
    let wibDueDate = null;
    if (dueDate) {
      const localDate = new Date(dueDate);
      if (!isNaN(localDate.getTime())) {
        wibDueDate = localDate.toISOString();
      }
    }
    
    const formattedItemsPayload = selectedItems.map((item: any) => ({
      product_id: item.product_id || item.id, // Fallback check ensuring database UUID carries through
      name: item.name,
      quantity: item.quantity,
      price_at_sale: item.price_at_sale
    }));

    if (editingOrder) {
      const updatePayload = {
        customer_name: customerName,
        customer_phone: sanitizedPhone,
        due_date: wibDueDate,
        extra_notes: extraNotes || null,
        items: formattedItemsPayload,
        total_price: orderTotal 
      };

      const updatePromise = updateOrderFields(editingOrder.id, updatePayload as any);

      toast.promise(updatePromise, {
        loading: "Updating order...",
        success: () => {
          onClose();
          return `Order for ${customerName} updated successfully!`;
        },
        error: (err) => `Failed to update: ${err?.message || "Unknown error"}`
      });

    } else {
      // RUN CREATE PIPELINE
      const fullOrderPayload = {
        customer_name: customerName,
        customer_phone: sanitizedPhone,
        payment_status: "Unpaid" as const,
        order_status: "In Progress" as const,
        due_date: wibDueDate,
        extra_notes: extraNotes || null,
        items: formattedItemsPayload,
        total_price: orderTotal
      };

      const createPromise = createOrder(fullOrderPayload);

      toast.promise(createPromise, {
        loading: "Creating order...",
        success: () => {
          onClose();
          return `Order for ${customerName} created successfully!`;
        },
        error: (err) => `Failed to create: ${err?.message || "Unknown error"}`
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl flex flex-col max-h-[90vh]">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-brand-neutral-100 p-5">
          <h2 className="text-xl font-bold font-soft-sans text-brand-primary">
            {editingOrder ? "Edit Order Detail" : "Add Order"}
          </h2>
          <button 
            onClick={onClose} 
            className="rounded-lg p-2 text-brand-primary-400 hover:bg-brand-primary-50 hover:text-brand-primary-600 transition"
          >
            ✕ 
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4 font-soft-data">
          <div>
            <label className="block text-sm font-semibold text-brand-primary mb-1">Customer Name</label>
            <input
              type="text"
              required
              placeholder="Jane Doe"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="w-full rounded-xl border border-brand-neutral-100 px-4 py-2.5 text-sm text-brand-primary focus:border-brand-primary focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-brand-primary mb-1">Customer Number</label>
            <input
              type="tel"
              required
              maxLength={14}
              placeholder="628xxxxxxxx"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(sanitizeIndonesianPhone(e.target.value))}
              className="w-full rounded-xl border border-brand-neutral-100 px-4 py-2.5 text-sm text-brand-primary focus:border-brand-primary focus:outline-none font-mono"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-brand-primary mb-1">Due Date</label>
            <input
              type="datetime-local"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-xl border border-brand-neutral-100 px-4 py-2.5 text-sm text-brand-primary focus:border-brand-primary focus:outline-none"
            />
          </div>

          <hr className="border-brand-neutral-100 my-4" />

          {/* Dynamic Item List Subsegment */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-semibold text-brand-primary">Order Items</label>
                <button type="button" onClick={handleAddItemRow} className="text-xs font-bold text-brand-primary hover:underline">
                  + Add Item
                </button>
            </div>

            {availableProducts.length === 0 && (
              <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-xl p-3">
                Loading...
              </p>
            )}

            {selectedItems.map((item, index) => (
              <div key={index} className="flex items-center gap-2 rounded-xl bg-brand-neutral-50 p-2 border border-brand-neutral-100">
                <select
                  required
                  value={item.product_id ?? ""}
                  onChange={(e) => handleItemChange(index, "product_id", e.target.value)}
                  className="flex-1 rounded-lg border border-brand-neutral-100 bg-white p-1 text-xs text-brand-primary focus:outline-none disabled:opacity-70"
                >
                  {/* If product_id is empty, show a placeholder option */}
                  {(!item.product_id) && <option value="">Select a product...</option>}

                  {availableProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (Stock: {p.stock})
                    </option>
                  ))}
                </select>

                <input
                  type="number"
                  min="1"
                  required
                  value={item.quantity}
                  onChange={(e) => handleItemChange(index, "quantity", e.target.value)}
                  onBlur={() => {
                    if (!item.quantity || Number(item.quantity) < 1) {
                      handleItemChange(index, "quantity", 1);
                    }
                  }}
                  className="w-16 rounded-lg border border-brand-neutral-100 bg-white p-2 text-xs text-center text-brand-primary focus:outline-none disabled:opacity-70"
                />

                  <button 
                    type="button" 
                    onClick={() => handleRemoveItemRow(index)} 
                    className="text-red-500 hover:bg-red-50 p-2 rounded-lg text-xs">
                    ✕
                  </button>
              </div>
            ))}
          </div>

          <hr className="border-brand-neutral-100 my-4" />
            
          {/* Extra Notes */}
          <div>
            <label className="block text-sm font-semibold text-brand-primary mb-1">Additional Notes</label>
            <textarea
              rows={2}
              placeholder="Example: No cheese, add birthday message..."
              value={extraNotes}
              onChange={(e) => setExtraNotes(e.target.value)}
              className="w-full rounded-xl border border-brand-neutral-100 px-4 py-2.5 text-sm text-brand-primary focus:border-brand-primary focus:outline-none resize-none"
            />
          </div>

          {/* Display Total Price & Submit Button */}
          <div className="flex items-center justify-between pt-4 border-t border-brand-neutral-100">
            
            {/* Display Total Price */}
            <span className="text-lg font-extrabold text-brand-action font-mono text-shadow-sm">
              Rp {orderTotal.toLocaleString("id-ID")}
            </span>

            {/* Submit Button */}
            <button 
              type="submit" 
              className="rounded-xl bg-brand-primary px-7 py-2.5 text-sm font-bold text-white hover:opacity-90 transition shadow-md hover:shadow-lg flex items-center justify-center"
            >
              {editingOrder ? "Save Changes" : "Create Order"}
            </button>
            
          </div>

        </form>
      </div>
    </div>
  );
}