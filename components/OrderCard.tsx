"use client";

import React, { useState } from "react";
import { useOrderStore, type Order } from "@/store/useOrderStore"; 
import ReceiptModal from "@/components/ReceiptModal";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

interface OrderCardProps {
  order: Order;
}

// Pulls initials from a customer name for the avatar fallback — first + last
// word's first letter for multi-word names, first two letters otherwise.
function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function OrderCard({ order }: OrderCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const updateOrderStatus = useOrderStore((state) => state.updateOrderStatus); 
  const updatePaymentStatus = useOrderStore((state) => state.updatePaymentStatus);
  const openEditModal = useOrderStore((state) => state.openEditModal);
  const isAdmin = useOrderStore((state) => state.isAdmin);

  // Compute total properties across nested items dynamically
  const itemsList = order.items || [];
  const totalItemTypesCount = order.items.length;
  const totalQuantity = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = order.items.reduce((sum, item) => sum + (item.price_at_sale * item.quantity), 0);

  // Theme-compliant semantic status styling definitions
  const paymentStyles = {
    Paid: {
      bg: "bg-status-paid/10",
      text: "text-status-paid",
      border: "border-status-paid/20",
    },
    Unpaid: {
      bg: "bg-status-unpaid/10",
      text: "text-status-unpaid",
      border: "border-status-unpaid/20",
    },
  };

  const formatDueDate = (isoString: string | null) => {
    if (!isoString) return "-";
  
    // formatting for strict mobile engines
    const cleanStr = isoString.replace(" ", "T");
    const date = new Date(cleanStr);
    
    // Mobile crash safety guard
    if (isNaN(date.getTime())) return "-";
    return new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      hour12: false,
      timeZone: "Asia/Jakarta"
    }).format(date);
  };

  const orderStatusStyles = {
    "In Progress": "bg-status-progress/10 text-status-progress border-status-progress/20",
    "Ready": "bg-brand-action/10 text-brand-action border-brand-action/20", 
    "Done": "bg-gray-100 text-gray-500 border-gray-200", 
    "Canceled": "bg-red-100 text-red-500 border-red-200 line-through",
  };

  const handleCancelClick = async (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevents row from toggling accordion open/closed
    const confirmCancel = window.confirm(
      `Are you sure you want to cancel the order for ${order.customer_name}?`
    );
    
    if (confirmCancel) {
      await updateOrderStatus(order.id, "Canceled");
    }
  };
  
  const isClosed = order.order_status === "Done" || order.order_status === "Canceled";
  const isCanceled = order.order_status === "Canceled";
  const isDoneClickable = order.payment_status === "Paid" && order.order_status === "Ready";

  const [isReceiptOpen, setIsReceiptOpen] = useState(false);

  return (
    <div className={`border rounded-xl shadow-sm transition-all overflow-hidden duration-200 
      ${isCanceled
        ? "bg-red-50/20 border-red-100/70 opacity-60"
        : isClosed 
          ? "bg-gray-50/50 border-brand-neutral/5 opacity-70" 
          : "bg-brand-surface border-brand-neutral/10 hover:border-brand-neutral/20"
      }`}>
      
      {/* --- COLLAPSED MASTER VIEW CONTAINER --- */}
      <div 
        onClick={() => setIsExpanded(!isExpanded)}
        className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer select-none"
      >
        <div className="flex items-center gap-3">
          <div className="flex-shrink-0">
            <Avatar className={`h-10 w-10 border ${paymentStyles[order.payment_status]?.border}`}>
              <AvatarFallback
                className={`font-bold text-xs ${paymentStyles[order.payment_status]?.bg} ${paymentStyles[order.payment_status]?.text}`}
              >
                {getInitials(order.customer_name)}
              </AvatarFallback>
            </Avatar>
          </div>
          
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className={`font-bold text-base ${isClosed ? "text-gray-500 line-through" : "text-brand-primary"}`}>
                {order.customer_name}
              </h3>
              
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${paymentStyles[order.payment_status]?.bg} ${paymentStyles[order.payment_status]?.text} ${paymentStyles[order.payment_status]?.border}`}>
                {order.payment_status}
              </span>

              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${orderStatusStyles[order.order_status]}`}>
                {order.order_status}
              </span>
            </div>
            
            <p className="text-xs text-brand-neutral/70">
              <span className="font-medium text-brand-neutral">{totalItemTypesCount} variants</span>  &bull;  <span className="font-semibold font-data text-brand-neutral">{totalQuantity} stoples</span>
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between md:justify-end gap-3 border-t md:border-t-0 pt-3 md:pt-0 border-brand-neutral/5">
          <div className="text-right hidden md:block">
            <p className="text-xs text-brand-neutral/50">Estimated Total</p>
            <p className={`text-sm font-bold font-data ${isClosed ? "text-gray-400" : "text-brand-primary"}`}>
              Rp {totalPrice.toLocaleString("id-ID")}
            </p>
          </div>
          <span className={`text-brand-neutral/40 justify-right transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`}>
            ▼
          </span>
        </div>
      </div>

      {/* --- DETAIL EXPANDED BREAKDOWN COMPONENT VIEW --- */}
      {isExpanded && (
        <div className="bg-brand-bg/40 border-t border-brand-neutral/5 px-4 py-4 space-y-4 animate-fadeIn">
          <div className="grid grid-cols-1 gap-4">
            
            {/* Itemized Order Receipt Grid */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-brand-neutral/60 tracking-wider uppercase">Product Breakdown</p>
              <div className="bg-brand-surface border border-brand-neutral/10 rounded-lg overflow-hidden divide-y divide-brand-neutral/5">
                {itemsList.map((item) => (
                  <div key={item.id} className="px-3 py-2.5 flex items-center justify-between text-sm">
                    <div>
                      <p className={`font-semibold ${isClosed ? "text-gray-500" : "text-brand-primary"}`}>{item.name}</p>
                      <p className="text-xs text-brand-neutral/60 font-data">
                        {item.quantity} x Rp {item.price_at_sale.toLocaleString("id-ID")}
                      </p>
                    </div>
                    <p className="font-medium font-data text-brand-neutral">
                      Rp {(item.quantity * item.price_at_sale).toLocaleString("id-ID")}
                    </p>
                  </div>
                ))}
              </div>

              {order.due_date && (
              <div className="space-y-1.5 pt-1">
                <p className="text-xs font-bold text-brand-neutral/60 tracking-wider uppercase">Schedule Details</p>
                <p className="text-sm text-brand-neutral font-medium">
                  Due date: <span className={`font-bold font-data ${isClosed ? "text-gray-500" : "text-brand-primary"}`}> {formatDueDate(order.due_date)} WIB</span>
                </p>
              </div>
              )}
                
              {order.extra_notes && (
                <div className="space-y-1 pt-1">
                  <p className="text-xs font-bold text-brand-neutral/60 tracking-wider uppercase">Extra Notes</p>
                  <p className="text-sm italic text-brand-neutral/80 bg-brand-surface p-3 rounded-xl border border-brand-neutral/5 shadow-inner">
                    "{order.extra_notes}"
                  </p>
                </div>
              )}

              <div className="border-t border-brand-neutral/5 pt-2.5 flex justify-between items-end">
                <div>
                  <p className="text-xs text-brand-neutral/50">Total Qty</p>
                  <p className="text-base font-bold font-data text-brand-neutral">{totalQuantity} Items</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-brand-neutral/50">Invoice Total</p>
                  <p className={`text-xl font-black font-data ${isClosed ? "text-gray-500" : "text-brand-action"}`}>
                    Rp {totalPrice.toLocaleString("id-ID")}
                  </p>
                </div>
              </div>

              {/* INTERACTIVE FOOTER ACTIONS: Only visible if order is active */}
              {!isClosed && isAdmin && (
                <div className="mt-2 pt-3 border-t border-brand-neutral/5 flex justify-between items-center gap-2">
                  {/* Cancel Button */}
                  <button
                    type="button"
                    onClick={handleCancelClick}
                    title="Cancel Order"
                    className="group flex px-2 py-2 items-center justify-center rounded-xl bg-red-50 text-red-500 border border-red/20 hover:bg-red-500 shadow-sm hover:text-white transition-all duration-200"
                  >
                  {/* Cancel Icon */}
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                      strokeWidth={2}
                      stroke="currentColor"
                      className="h-5 w-5 transition-transform group-hover:scale-110"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M14.74 9l-.34 9m-4.78 0L9.3 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"
                      />
                    </svg>
                  </button>
                  
                  {/* Edit Button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation(); 
                      openEditModal(order);
                    }}
                    className="flex items-center gap-1.5 text-xs px-2 py-2 border border-brand-neutral/20 text-brand-neutral/80 justify-center rounded-xl bg-brand-surface shadow-sm hover:bg-brand-bg/50 transition"
                  >
                    <svg 
                      className="w-5 h-5" 
                      fill="none" 
                      viewBox="0 0 24 24" 
                      stroke="currentColor" 
                      strokeWidth={2}
                      >
                      <path 
                        strokeLinecap="round" 
                        strokeLinejoin="round" 
                        d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" 
                        />
                    </svg>
                  </button>

                  {/* Send Receipt Button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsReceiptOpen(true);
                    }}
                    className="flex items-center gap-1.5 px-2 py-2 text-xs justify-center rounded-xl bg-emerald-500/10 text-emerald-600 border border-emerald/20 shadow-sm hover:bg-emerald-500/20 mr-auto transition-colors"
                  >
                    <svg 
                      className="w-5 h-5 fill-current" 
                      viewBox="0 0 24 24"
                      >
                      <path 
                        d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981z"
                        />
                    </svg>
                  </button>

                  {/* Status Action Buttons */}
                  {order.payment_status === "Unpaid" ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirm(`Change payment status for ${order.customer_name} to "Paid"?`)) {
                          updatePaymentStatus(order.id, "Paid");
                        }
                      }}
                      className="text-xs font-bold px-4 py-1 bg-brand-action text-white border border-brand-action/20 rounded-xl shadow-md hover:opacity-90 transition"
                    >
                      Mark As Paid
                    </button>
                  ) : (
                    order.order_status !== "Done" && (
                      <button
                        type="button"
                        disabled={!isDoneClickable}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (confirm(`Complete order for ${order.customer_name}?`)) {
                            updateOrderStatus(order.id, "Done");
                          }
                        }}
                        title={!isDoneClickable ? "Order must be Ready before marking as Done" : "Mark as Done"}
                        className={`text-xs font-bold px-4 py-1 rounded-xl shadow-md transition border ${
                        isDoneClickable
                          ? "bg-green-600 text-white border-green-600/20 hover:bg-green-700 user-select: none; cursor-pointer"
                          : "bg-gray-200 text-gray-400 border-gray-300 cursor-not-allowed"
                      }`}
                      >
                        Mark As Done ✓
                      </button>
                      )
                    )}
                  </div>
              )}

              {/* Receipt Preview & Share Modal */}
              <ReceiptModal
                isOpen={isReceiptOpen}
                onClose={() => setIsReceiptOpen(false)}
                order={order}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}