"use client";

import Navbar from "@/components/Navbar";
import LoginBanner from "@/components/LoginBanner";
import QuickStats from "@/components/QuickStats";
import OrderSection from "@/components/OrderSection";
import AddOrderContainer from "@/components/AddOrderContainer";

export default function Home() {
  return (
    <div className="flex flex-col min-h-screen bg-brand-bg font-sans antialiased">
      <Navbar />

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-6 space-y-6">
        <LoginBanner />
        <QuickStats />
        <OrderSection />
        <AddOrderContainer />
      </main>
    </div>
  );
}