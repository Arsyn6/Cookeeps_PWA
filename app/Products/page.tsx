"use client";

import Navbar from "@/components/Navbar";
import AddProductModal from "@/components/AddProductModal";
import ProductFilterBar from "@/components/ProductFilter";
import ProductGrid from "@/components/ProductGrid";
import {useProductsPage} from "@/app/hooks/useProductsPage";

export default function ProductsPage() {
  const {
    processedProducts,
    isLoadingProducts,
    searchTerm,
    setSearchTerm,
    categoryFilter,
    setCategoryFilter,
    stockStatusFilter,
    setStockStatusFilter,
    sortBy,
    setSortBy,
    isAddOpen,
    setIsAddOpen,
    editingStockIds,
    toggleEditMode,
    updateStockLevel,
    deleteProduct,
  } = useProductsPage();

  if (isLoadingProducts) {
    return (
      <div className="flex flex-col min-h-screen bg-brand-bg font-sans antialiased">
        <Navbar />
        <main className="flex-1 flex items-center justify-center text-sm font-medium text-brand-neutral/60">
          Loading fresh batch inventory items... 🥖
        </main>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-brand-bg font-sans antialiased">
      <Navbar />
      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-6 space-y-6">
        <section className="w-full p-5 sm:p-6 bg-brand-surface border border-brand-neutral/10 rounded-2xl shadow-sm space-y-5">
          <h1 className="text-nav-bg text-xl font-bold">All Products</h1>
          <ProductFilterBar
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            categoryFilter={categoryFilter}
            setCategoryFilter={setCategoryFilter}
            sortBy={sortBy}
            setSortBy={setSortBy}
            stockStatusFilter={stockStatusFilter}
            setStockStatusFilter={setStockStatusFilter}
            onOpenAddModal={() => setIsAddOpen(true)}
          />
          <ProductGrid
            products={processedProducts}
            editingStockIds={editingStockIds}
            toggleEditMode={toggleEditMode}
            updateStockLevel={updateStockLevel}
            deleteProduct={deleteProduct}
          />
        </section>
        <AddProductModal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} />
      </main>
    </div>
  );
}