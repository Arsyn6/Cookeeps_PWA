
import { StockLogItem } from "@/app/hooks/useHistoryPage";

interface StockLogTableProps {
  logs: StockLogItem[];
  isLoading: boolean;
}

export default function StockLogTable({ logs, isLoading }: StockLogTableProps) {
  if (isLoading) {
    return (
      <div className="py-12 text-center text-xs font-medium text-brand-neutral/50">
        Loading...
      </div>
    );
  }

  if (logs.length === 0) {
    return (
      <div className="py-12 text-center text-brand-neutral/40 text-xs border border-dashed border-brand-neutral/10 rounded-xl">
        No inventory changes logged yet.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs border-collapse">
        <thead>
          <tr className="border-b border-brand-neutral/10 text-brand-neutral/40 uppercase tracking-wider font-bold">
            <th className="pb-3 font-semibold">Timestamp</th>
            <th className="pb-3 font-semibold">Product</th>
            <th className="pb-3 font-semibold text-center">Adjustment</th>
            <th className="pb-3 font-semibold text-center">Final Stock</th>
            <th className="pb-3 font-semibold text-right">Context Reason</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-brand-neutral/5 text-brand-primary font-medium">
          {logs.map((log) => {
            const isPositive = log.change_amount > 0;
            const formattedDate = new Date(log.created_at).toLocaleString("id-ID", {
              dateStyle: "short",
              timeStyle: "short",
            });

            const productName = Array.isArray(log.products)
              ? log.products[0]?.name
              : log.products?.name;

            return (
              <tr key={log.id} className="hover:bg-brand-bg/20 transition-colors">
                <td className="py-3 text-brand-neutral/60 whitespace-nowrap">{formattedDate}</td>
                <td className="py-3 font-bold text-nav-bg">{productName || "Deleted Item"}</td>
                <td className="py-3 text-center whitespace-nowrap">
                  <span
                    className={`px-2 py-0.5 rounded-md font-mono font-bold ${
                      isPositive ? "bg-green-50 text-green-600" : "bg-red-50 text-red-600"
                    }`}
                  >
                    {isPositive ? `+${log.change_amount}` : log.change_amount}
                  </span>
                </td>
                <td className="py-3 text-center font-mono">{log.new_stock} pcs</td>
                <td className="py-3 text-right text-brand-neutral/60 italic">{log.reason}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}