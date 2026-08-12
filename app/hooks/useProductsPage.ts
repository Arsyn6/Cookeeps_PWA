import { useState, useMemo, useEffect } from "react";
import { useOrderStore } from "@/store/useOrderStore";

export function useProductsPage() {
  const products = useOrderStore((state) => state.products);
  const fetchProducts = useOrderStore((state) => state.fetchProducts);
  const updateStockLevel = useOrderStore((state) => state.updateStockLevel);
  const isLoadingProducts = useOrderStore((state) => state.isLoadingProducts);
  const deleteProduct = useOrderStore((state) => state.deleteProduct);

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingStockIds, setEditingStockIds] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"all" | "cookies" | "cake" | "none">("all");
  const [stockStatusFilter, setStockStatusFilter] = useState<"all" | "low" | "out">("all");
  const [sortBy, setSortBy] = useState<"date-asc" | "date-desc" | "name-asc" | "name-desc">("date-asc");

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const toggleEditMode = (id: string) => {
    setEditingStockIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const processedProducts = useMemo(() => {
    return products
      .filter((product) => {
        const matchesSearch = product.name.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesCategory = categoryFilter === "all" || product.tag === categoryFilter;
        const matchesStock =
          stockStatusFilter === "all" ||
          (stockStatusFilter === "out" && product.currentStock === 0) ||
          (stockStatusFilter === "low" && product.currentStock > 0 && product.currentStock <= product.lowStockThreshold);

        return matchesSearch && matchesCategory && matchesStock;
      })
      .sort((a, b) => {
        if (sortBy === "name-asc") return a.name.localeCompare(b.name);
        if (sortBy === "name-desc") return b.name.localeCompare(a.name);
        return 0;
      });
  }, [products, searchTerm, categoryFilter, stockStatusFilter, sortBy]);

  return {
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
  };
}