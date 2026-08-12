"use client";

import React, { useState } from "react";
import AddOrderModal from "@/components/AddOrderModal";
import { useOrderStore } from "@/store/useOrderStore";
import { useAuth } from "@/app/hooks/useAuth";

export default function AddOrderContainer() {
  const { user } = useAuth();
  const [isAddOpen, setIsAddOpen] = useState(false);
  
  const products = useOrderStore((state) => state.products);
  const isEditModalOpen = useOrderStore((state) => state.isEditModalOpen);
  const closeEditModal = useOrderStore((state) => state.closeEditModal);

  if (!user) return null;

  const isModalVisible = isAddOpen || isEditModalOpen;

  const handleClose = () => {
    setIsAddOpen(false);
    closeEditModal();
  };

  return (
    <>
      <AddOrderModal
        isOpen={isModalVisible}
        onClose={handleClose}
        availableProducts={products.map((p) => ({
          id: p.id,
          name: p.name,
          price: p.price,
          stock: p.currentStock,
        }))}
      />

      <button
        onClick={() => setIsAddOpen(true)}
        type="button"
        title="Add New Order"
        className="fixed bottom-8 right-8 z-50 flex h-16 w-16 items-center justify-center rounded-full bg-brand-primary text-white shadow-lg shadow-brand-primary/30 hover:opacity-90 active:scale-95 transition-all duration-200 focus:outline-none cursor-pointer"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={3}
          stroke="currentColor"
          className="h-6 w-6"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
        </svg>
      </button>
    </>
  );
}