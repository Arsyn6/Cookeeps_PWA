"use client";

import React, { useState, useRef } from "react";
import { toPng } from "html-to-image";

interface OrderItem {
  name: string;
  quantity: number;
  priceEach?: number;
  price_at_sale?: number; 
}

interface Order {
  id: string;
  customer_name: string;
  customer_phone: string;
  payment_status: "Paid" | "Unpaid";
  due_date?: string | null;
  created_at?: string | null;
  items: OrderItem[];
}

interface ReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: Order | null;
}

export default function ReceiptModal({ isOpen, onClose, order }: ReceiptModalProps) {
  const [address, setAddress] = useState("");
  const [deliveryFee, setDeliveryFee] = useState<number>(0);
  const [discountPercent, setDiscountPercent] = useState<number>(0);
  const [additionalFee, setAdditionalFee] = useState<number>(0);
  const [isGenerating, setIsGenerating] = useState(false);

  const receiptRef = useRef<HTMLDivElement>(null);


  if (!isOpen || !order) return null;

  // Helper to get item price regardless of key name
  const getItemPrice = (item: OrderItem) => item.priceEach ?? item.price_at_sale ?? 0;

  // Formatting calculations
  const subtotal = order.items.reduce(
    (acc, item) => acc + item.quantity * getItemPrice(item),
    0
  );
  const discountAmount = Math.round((subtotal * (discountPercent || 0)) / 100);
  const grandTotal = subtotal - discountAmount + (deliveryFee || 0) + (additionalFee || 0);

  const totalItems = order.items.length;
  const totalQty = order.items.reduce((acc, item) => acc + item.quantity, 0);

  const formatRupiah = (val: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(val);

  const cleanPhoneNumber = (phone: string) => {
    let cleaned = phone.replace(/\D/g, "");
    if (cleaned.startsWith("0")) {
      cleaned = "62" + cleaned.slice(1);
    }
    return cleaned;
  };

  const statusTranslate = (status: "Paid" | "Unpaid") => {
    switch (status) {
      case "Paid":
        return "Lunas";
      case "Unpaid":
        return "Belum Lunas";
    }
  };

  // Capture thermal receipt div as high-res PNG image blob/download

  const generatePngBlob = async (): Promise<Blob | null> => {
    if (!receiptRef.current) return null;
    setIsGenerating(true);
    try {
      const dataUrl = await toPng(receiptRef.current, {
        cacheBust: true,
        pixelRatio: 3, // High-DPI crisp capture
      });

      const response = await fetch(dataUrl);
      return await response.blob();
    } catch (err) {
      console.error("Failed to generate receipt image:", err);
      return null;
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadPng = async () => {
    const blob = await generatePngBlob();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Nota-${order.customer_name.replace(/\s+/g, "_")}-${order.id.slice(0, 8)}.png`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleWhatsAppShare = async () => {
    // Download image automatically for user to attach
    await handleDownloadPng();

    // Prepare intro message text
    const formattedPhone = cleanPhoneNumber(order.customer_phone);
    const messageText =
      `Halo *${order.customer_name}*, terima kasih telah memesan di *Sissy Cookies*!\n\n` +
      `Berikut ringkasan nota/invoice pesanan anda:\n` +
      `• *Total Tagihan:* ${formatRupiah(grandTotal)}\n` +
      `• *Status Pembayaran:* ${statusTranslate(order.payment_status)}\n\n`+
      `• *Transfer BCA:* 00602112660\n`;

    const waUrl = `https://wa.me/${formattedPhone}?text=${encodeURIComponent(messageText)}`;
    window.open(waUrl, "_blank");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-md bg-brand-surface rounded-2xl shadow-xl overflow-hidden border border-brand-neutral/10 my-8">
        {/* Modal Header */}
        <div className="flex justify-between items-center px-5 py-4 border-b border-brand-neutral/10 bg-brand-bg/50">
          <h2 className="text-lg font-bold text-brand-primary">Receipt Preview</h2>
          <button
            onClick={onClose}
            className="text-brand-neutral/60 hover:text-brand-primary p-1 rounded-lg text-sm font-semibold"
          >
            ✕
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Optional Fields Form */}
          <div className="bg-brand-bg/40 p-3.5 rounded-xl border border-brand-neutral/10 space-y-3 text-xs">
            <p className="font-bold text-brand-primary text-xs uppercase tracking-wider">
              Additional Detail (Optional)
            </p>
            
            <div>
              <label className="block text-brand-neutral font-semibold mb-1">Delivery Address</label>
              <input
                type="text"
                placeholder="Jl. Raya No. 12, Jakarta"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-1.5 bg-brand-surface border border-brand-neutral/40 rounded-lg focus:outline-none focus:border-brand-action text-brand-primary placeholder:text-brand-neutral/60"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-brand-neutral font-semibold mb-1">Delivery Fee (Rp)</label>
                <input
                  type="number"
                  min="0"
                  placeholder="0"
                  value={deliveryFee || ""}
                  onChange={(e) => setDeliveryFee(Number(e.target.value))}
                  className="w-full px-3 py-1.5 bg-brand-surface border border-brand-neutral/40 rounded-lg focus:outline-none focus:border-brand-action text-brand-primary placeholder:text-brand-neutral/60"
                />
              </div>
              <div>
                <label className="block text-brand-neutral font-semibold mb-1">Discount (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  placeholder="0"
                  value={discountPercent || ""}
                  onChange={(e) => setDiscountPercent(Number(e.target.value))}
                  className="w-full px-3 py-1.5 bg-brand-surface border border-brand-neutral/40 rounded-lg focus:outline-none focus:border-brand-action text-brand-primary placeholder:text-brand-neutral/60"
                />
              </div>
              </div>
              <div>
                <label className="block text-brand-neutral font-semibold mb-1">Additional Fee (Rp)</label>
                <input
                  type="number"
                  min="0"
                  placeholder="0"
                  value={additionalFee || ""}
                  onChange={(e) => setAdditionalFee(Number(e.target.value))}
                  className="w-full px-3 py-1.5 bg-brand-surface border border-brand-neutral/40 rounded-lg focus:outline-none focus:border-brand-action text-brand-primary placeholder:text-brand-neutral/60"
                />
            </div>
          </div>

          {/* Thermal Receipt Preview Box */}
          <div className="flex justify-center bg-zinc-200 p-4 rounded-xl overflow-x-auto">
            <div
              ref={receiptRef}
              className="w-[320px] bg-zinc-50 p-5 rounded-lg text-zinc-800 font-mono text-[11px] leading-relaxed shadow-sm border border-zinc-300 select-none"
            >
              {/* Header / Logo */}
              <div className="text-center space-y-1 pb-3">
                <div className="flex justify-center items-center gap-1.5">
                  <img
                    src= "/SissyCookies-logo.jpeg"
                    alt="Sissy Cookies Logo"
                    className="rounded h-14 w-auto object-contain mx-auto"
                  />
                </div>
                <div className="flex justify-center items-center gap-1.5">
                  <h1 className="font-sans font-bold text-base text-brand-primary">
                    Sissy Cookies
                  </h1>
                </div>
                <p className="text-[10px] text-brand-primary leading-tight">
                  Jl. Garuda Kencana III, Kencana Loka, BSD City<br />
                  Contact: 081398715876
                </p>
              </div>

              <div className="border-b border-dashed border-zinc-400 my-2" />

              {/* Order Meta Info */}
              <div className="space-y-1 text-[10px]">
                <div className="flex justify-between">
                  <span>{new Date(order.created_at || Date.now()).toLocaleDateString("en-GB", { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                  <span className="font-bold">#{order.id.slice(0, 8).toUpperCase()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Customer:</span>
                  <span className="font-bold">{order.customer_name}</span>
                </div>
                {address && (
                  <div className="flex justify-between">
                    <span>Address:</span>
                    <span className="font-bold text-right max-w-[170px] truncate">{address}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Payment:</span>
                  <span className={`font-bold ${order.payment_status === "Paid" ? "text-emerald-700" : "text-amber-700"}`}>
                    {order.payment_status.toUpperCase()}
                  </span>
                </div>
              </div>

              <div className="border-b border-dashed border-zinc-400 my-2" />

              {/* Order Items Table */}
              <div className="space-y-1.5 py-1">
                {order.items.map((item, idx) => (
                  <div key={idx} className="flex justify-between items-start">
                    <span className="pr-2">
                      {item.quantity} {item.name}
                    </span>
                    <span className="whitespace-nowrap font-medium">
                      {formatRupiah(item.quantity * getItemPrice(item))}
                    </span>
                  </div>
                ))}
              </div>

              <div className="border-b border-dashed border-zinc-400 my-2" />

              {/* Totals Breakdown */}
              <div className="space-y-1 pt-1">
                <div className="flex justify-between text-[10px]">
                  <span>Subtotal</span>
                  <span>{formatRupiah(subtotal)}</span>
                </div>
                {discountPercent > 0 && (
                  <div className="flex justify-between text-[10px] text-emerald-700">
                    <span>Discount ({discountPercent}%)</span>
                    <span>-{formatRupiah(discountAmount)}</span>
                  </div>
                )}
                {deliveryFee > 0 && (
                  <div className="flex justify-between text-[10px]">
                    <span>Delivery Fee</span>
                    <span>{formatRupiah(deliveryFee)}</span>
                  </div>
                )}
                {additionalFee > 0 && (
                  <div className="flex justify-between text-[10px]">
                    <span>Additional Fee</span>
                    <span>{formatRupiah(additionalFee)}</span>
                  </div>
                )}
                <div className="flex justify-between text-xs font-bold pt-1 border-t border-zinc-300">
                  <span>Total</span>
                  <span>{formatRupiah(grandTotal)}</span>
                </div>
              </div>

              <div className="border-b border-dashed border-zinc-400 my-2" />

              <div className="flex justify-between text-[10px] text-zinc-600">
                <span>Total Items: {totalItems}</span>
                <span>Total Qty: {totalQty}</span>
              </div>

              <div className="border-b border-dashed border-zinc-400 my-2" />

              {/* Payment Instructions */}
              <div className="text-center pt-1 text-[10px] text-brand-primary space-y-2">
                <p>Payment can be made via:</p>
                <p className="font-bold text-brand-primary ">BCA Transfer: 00602112660</p>
                <p className="pt-2 italic">Thank you for your order!</p>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Action Buttons */}
        <div className="flex items-center justify-end gap-3 px-5 py-4 bg-brand-bg/60 border-t border-brand-neutral/10">
          <button
            onClick={handleDownloadPng}
            disabled={isGenerating}
            className="flex items-center gap-1.5 px-2 py-2 text-xs font-semibold rounded-xl bg-brand-surface border border-brand-neutral/40 shadow-md text-brand-primary hover:bg-brand-bg transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
          </button>

          <button
            onClick={handleWhatsAppShare}
            disabled={isGenerating}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-emerald-600 text-white hover:bg-emerald-500 shadow-md transition-colors"
          >
            <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
              <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981z"/>
            </svg>
            Send to WhatsApp
          </button>
        </div>
      </div>
    </div>
  );
}