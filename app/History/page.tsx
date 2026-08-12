"use client";

import Navbar from "@/components/Navbar";
import OrderCard from "@/components/OrderCard";
import HistoryTabs from "@/components/HistoryTabs";
import StockLogTable from "@/components/StockLogTable";
import { useHistoryPage } from "@/app/hooks/useHistoryPage";

export default function HistoryPage() {
  const { activeTab, setActiveTab, stockLogs, isLoadingLogs, historicalOrders } = useHistoryPage();

  return (
    <div className="flex flex-col min-h-screen bg-brand-bg font-sans antialiased">
      <Navbar />

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-6 space-y-6">
        <HistoryTabs activeTab={activeTab} setActiveTab={setActiveTab} />

        {activeTab === "orders" && (
          <section className="space-y-4 animate-in fade-in duration-150">
            {historicalOrders.length > 0 ? (
              <div className="space-y-3">
                {historicalOrders.map((order) => (
                  <OrderCard
                    key={order.id}
                    order={{
                      id: order.id,
                      customer_name: order.customer_name,
                      customer_phone: order.customer_phone,
                      payment_status: order.payment_status,
                      order_status: order.order_status,
                      due_date: order.due_date,
                      items: order.items || [],
                      extra_notes: order.extra_notes,
                    }}
                  />
                ))}
              </div>
            ) : (
              <div className="py-16 text-center border border-dashed border-brand-neutral/20 rounded-2xl bg-brand-surface text-brand-neutral/40 text-xs">
                No past finalized order receipts found.
              </div>
            )}
          </section>
        )}

        {activeTab === "stock" && (
          <section className="bg-brand-surface border border-brand-neutral/10 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4 animate-in fade-in duration-150">
            <h2 className="text-nav-bg text-base font-bold">Stock Log Timeline</h2>
            <StockLogTable logs={stockLogs} isLoading={isLoadingLogs} />
          </section>
        )}
      </main>
    </div>
  );
}