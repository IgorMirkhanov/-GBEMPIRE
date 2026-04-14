"use client";

import { DashboardOrder } from "@/types";

interface StatsCardsProps {
  orders: DashboardOrder[];
}

const formatCurrency = (amount: number) =>
  `${Math.round(amount).toLocaleString("ru-RU").replaceAll(",", " ")} ₸`;

export function StatsCards({ orders }: StatsCardsProps) {
  const totalRevenue = orders.reduce((sum, order) => sum + Number(order.total_sum || 0), 0);
  const totalOrders = orders.length;
  const averageCheck = totalOrders > 0 ? totalRevenue / totalOrders : 0;
  const citiesCount = new Set(orders.map((order) => order.city).filter(Boolean)).size;

  const cards = [
    { title: "Общая выручка", value: formatCurrency(totalRevenue) },
    { title: "Количество заказов", value: totalOrders.toLocaleString("ru-RU") },
    { title: "Средний чек", value: formatCurrency(averageCheck) },
    { title: "Количество городов", value: citiesCount.toLocaleString("ru-RU") },
  ];

  return (
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <article key={card.title} className="rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-sm">
          <p className="text-sm text-slate-300">{card.title}</p>
          <p className="mt-2 text-2xl font-semibold text-blue-500">{card.value}</p>
        </article>
      ))}
    </section>
  );
}
