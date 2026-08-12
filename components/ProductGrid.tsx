import React from "react";
import ProductCard from "@/components/ProductCard";

interface ProductGridProps {
  products: any[];
  editingStockIds: string[];
  toggleEditMode: (id: string) => void;
  updateStockLevel: (id: string, stock: number, reason?: string) => Promise<void>;
  deleteProduct: (id: string) => Promise<void> | void;
}

export default function ProductGrid({
  products,
  editingStockIds,
  toggleEditMode,
  updateStockLevel,
  deleteProduct,
}: ProductGridProps) {
  if (products.length === 0) {
    return (
      <div className="py-12 text-center space-y-1">
        <p className="text-base font-bold text-brand-primary">No matching products found</p>
        <p className="text-xs text-brand-neutral/60">Try adjusting your menu category tags or filtering criteria.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {products.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          isOutOfStock={product.currentStock === 0}
          isLowStock={product.currentStock > 0 && product.currentStock <= product.lowStockThreshold}
          isEditing={editingStockIds.includes(product.id)}
          toggleEditMode={toggleEditMode}
          updateStockLevel={updateStockLevel}
          deleteProduct={deleteProduct}
        />
      ))}
    </div>
  );
}