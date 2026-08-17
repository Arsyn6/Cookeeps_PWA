"use client";

import React from "react";
import OrderCard from "@/components/OrderCard";
import { useOrdersPage } from "@/app/hooks/useOrdersPage";

export default function OrderSection() {
  const {
    products,
    searchTerm,
    setSearchTerm,
    paymentFilter,
    setPaymentFilter,
    sortBy,
    setSortBy,
    filteredOrders,
  } = useOrdersPage();

  return (
    <section className="w-full p-5 sm:p-6 bg-brand-surface border border-brand-neutral/10 rounded-2xl shadow-sm shadow-brand-neutral/40 space-y-5">
      <h1 className="text-nav-bg text-xl font-bold">All Orders</h1>

      {/* Control Panel */}
      <div className="flex flex-col md:flex-row gap-3 justify-between items-center bg-brand-bg/30 p-3 rounded-xl border border-brand-neutral/5">
        <input
          type="text"
          placeholder="Search customer name..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full md:w-72 px-3.5 py-2 text-sm bg-brand-surface border border-brand-neutral/40 rounded-lg focus:outline-none focus:border-brand-action/50 text-brand-primary placeholder-brand-neutral/60 transition-colors"
        />

        <div className="flex flex-wrap w-full md:w-auto items-center gap-3 justify-end">
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-brand-neutral font-medium">Payment:</span>
            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value as any)}
              className="bg-brand-surface border border-brand-neutral/20 rounded-lg px-2.5 py-1.5 font-medium text-brand-primary focus:outline-none cursor-pointer"
            >
              <option value="All">All Transactions</option>
              <option value="Paid">Paid</option>
              <option value="Unpaid">Unpaid</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-brand-neutral font-medium">Sort By:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-brand-surface border border-brand-neutral/20 rounded-lg px-2.5 py-1.5 font-medium text-brand-primary focus:outline-none cursor-pointer"
            >
              <option value="date-asc">Due Date (Earliest First)</option>
              <option value="date-desc">Due Date (Latest First)</option>
              <option value="name-asc">Name (A to Z)</option>
              <option value="name-desc">Name (Z to A)</option>
            </select>
          </div>
        </div>
      </div>

      {/* List Output */}
      <div className="space-y-3">
        {filteredOrders.length > 0 ? (
          filteredOrders.map((order) => {
            const formattedItems = (order.items ?? []).map((item: any) => {
              if (item.name) return item;
              const matched = products.find((p) => p.id === item.product_id);
              return {
                name: matched ? matched.name : "Loading Product...",
                quantity: item.quantity,
                priceEach: item.price_at_sale ?? (matched ? matched.price : 0),
              };
            });

            return (
              <OrderCard
                key={order.id}
                order={{
                  id: order.id,
                  customer_name: order.customer_name,
                  customer_phone: order.customer_phone,
                  payment_status: order.payment_status,
                  order_status: order.order_status,
                  due_date: order.due_date,
                  items: formattedItems,
                  extra_notes: order.extra_notes,
                }}
              />
            );
          })
        ) : (
          <div className="py-12 text-center space-y-1">
            <p className="text-base font-bold text-brand-primary">No active orders found</p>
            <p className="text-xs text-brand-neutral/60">
              Try adjusting your tracking search parameters or filters.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}