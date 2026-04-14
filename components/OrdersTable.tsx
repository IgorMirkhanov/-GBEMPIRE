"use client";

import { DashboardOrder } from "@/types";

interface OrdersTableProps {
  orders: DashboardOrder[];
}

const formatCurrency = (amount: number) =>
  `${Math.round(amount).toLocaleString("ru-RU").replaceAll(",", " ")} ₸`;

const statusClasses: Record<string, string> = {
  new: "bg-blue-500/20 text-blue-400 border-blue-500/40",
  complete: "bg-green-500/20 text-green-400 border-green-500/40",
  cancel: "bg-red-500/20 text-red-400 border-red-500/40",
};

export function OrdersTable({ orders }: OrdersTableProps) {
  const latestOrders = [...orders]
    .sort((a, b) => new Date(b.created_at_crm).getTime() - new Date(a.created_at_crm).getTime())
    .slice(0, 20);

  return (
    <section className="rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-sm">
      <h2 className="mb-4 text-lg font-semibold">Последние 20 заказов</h2>
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700 text-left text-slate-300">
              <th className="px-3 py-2">№</th>
              <th className="px-3 py-2">Дата</th>
              <th className="px-3 py-2">Клиент</th>
              <th className="px-3 py-2">Сумма</th>
              <th className="px-3 py-2">Статус</th>
              <th className="px-3 py-2">Город</th>
            </tr>
          </thead>
          <tbody>
            {latestOrders.map((order) => (
              <tr key={order.crm_id} className="border-b border-slate-800 transition hover:bg-slate-800/70">
                <td className="px-3 py-2">{order.order_number}</td>
                <td className="px-3 py-2">{new Date(order.created_at_crm).toLocaleDateString("ru-RU")}</td>
                <td className="px-3 py-2">{order.customer_name || "-"}</td>
                <td className="px-3 py-2">{formatCurrency(Number(order.total_sum || 0))}</td>
                <td className="px-3 py-2">
                  <span
                    className={`inline-flex rounded-full border px-2 py-1 text-xs font-medium ${
                      statusClasses[order.status] ?? "border-slate-600 bg-slate-700/60 text-slate-200"
                    }`}
                  >
                    {order.status}
                  </span>
                </td>
                <td className="px-3 py-2">{order.city || "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
