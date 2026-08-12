import React from "react";

interface ProductFilterBarProps {
  searchTerm: string;
  setSearchTerm: (val: string) => void;
  categoryFilter: string;
  setCategoryFilter: (val: any) => void;
  sortBy: string;
  setSortBy: (val: any) => void;
  stockStatusFilter: string;
  setStockStatusFilter: (val: any) => void;
  onOpenAddModal: () => void;
}

export default function ProductFilterBar({
  searchTerm,
  setSearchTerm,
  categoryFilter,
  setCategoryFilter,
  sortBy,
  setSortBy,
  stockStatusFilter,
  setStockStatusFilter,
  onOpenAddModal,
}: ProductFilterBarProps) {
  return (
    <div className="flex flex-col md:flex-row gap-3 justify-between items-center bg-brand-bg/40 p-3 rounded-xl border border-brand-neutral/5">
      <div className="w-full md:w-72 relative">
        <input
          type="text"
          placeholder="Search product name..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full px-3.5 py-2 text-sm bg-brand-surface border border-brand-neutral/20 rounded-lg focus:outline-none focus:border-brand-neutral/80 text-brand-primary placeholder-brand-neutral transition-colors"
        />
      </div>

      <div className="flex flex-wrap w-full md:w-auto items-center gap-3 justify-end">
        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-brand-neutral font-medium">Category:</span>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="bg-brand-surface border border-brand-neutral/20 rounded-lg px-2.5 py-1.5 font-medium text-brand-primary focus:outline-none cursor-pointer"
          >
            <option value="all">All Categories</option>
            <option value="cookies">Cookies</option>
            <option value="cake">Cakes</option>
            <option value="none">Others</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-brand-neutral font-medium">Sort By Name:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="bg-brand-surface border border-brand-neutral/20 rounded-lg px-2.5 py-1.5 font-medium text-brand-primary focus:outline-none cursor-pointer"
          >
            <option value="name-asc">Ascending</option>
            <option value="name-desc">Descending</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-brand-neutral font-medium">Availability:</span>
          <select
            value={stockStatusFilter}
            onChange={(e) => setStockStatusFilter(e.target.value)}
            className="bg-brand-surface border border-brand-neutral/20 rounded-lg px-2.5 py-1.5 font-medium text-brand-primary focus:outline-none cursor-pointer"
          >
            <option value="all">All Conditions</option>
            <option value="low">Low On Stock</option>
            <option value="out">Sold Out</option>
          </select>
        </div>

        <button
          type="button"
          onClick={onOpenAddModal}
          className="w-full sm:w-auto px-3.5 py-2 bg-brand-primary text-white text-xs font-bold rounded-lg hover:opacity-90 active:scale-95 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={2.5}
            stroke="currentColor"
            className="h-3.5 w-3.5"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
          Add Product
        </button>
      </div>
    </div>
  );
}