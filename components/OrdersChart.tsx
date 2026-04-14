"use client";

import { useEffect, useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { DashboardOrder } from "@/types";

interface OrdersChartProps {
  orders: DashboardOrder[];
}

interface ChartPoint {
  sortKey: number;
  date: string;
  ordersCount: number;
  ordersSum: number;
}

const currencyFormatter = new Intl.NumberFormat("ru-RU");

export function OrdersChart({ orders }: OrdersChartProps) {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const chartData = useMemo<ChartPoint[]>(() => {
    const grouped = new Map<string, ChartPoint>();

    for (const order of orders) {
      const createdDate = new Date(order.created_at_crm);
      const day = createdDate.toLocaleDateString("ru-RU");
      const dayStart = new Date(createdDate);
      dayStart.setHours(0, 0, 0, 0);
      const current = grouped.get(day);

      if (current) {
        current.ordersCount += 1;
        current.ordersSum += Number(order.total_sum || 0);
      } else {
        grouped.set(day, {
          sortKey: dayStart.getTime(),
          date: day,
          ordersCount: 1,
          ordersSum: Number(order.total_sum || 0),
        });
      }
    }

    return [...grouped.values()].sort((a, b) => a.sortKey - b.sortKey);
  }, [orders]);

  return (
    <section className="rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-sm">
      <h2 className="mb-4 text-lg font-semibold">Динамика заказов</h2>
      <div className="h-80 w-full">
        {!isMounted ? (
          <div className="flex h-full items-center justify-center text-sm text-slate-400">
            Подготавливаем график...
          </div>
        ) : (
        <ResponsiveContainer>
          <AreaChart data={chartData}>
            <defs>
              <linearGradient id="countGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.5} />
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.05} />
              </linearGradient>
              <linearGradient id="sumGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#22c55e" stopOpacity={0.5} />
                <stop offset="95%" stopColor="#22c55e" stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#1e293b" />
            <XAxis dataKey="date" stroke="#94a3b8" />
            <YAxis yAxisId="left" stroke="#3b82f6" />
            <YAxis yAxisId="right" orientation="right" stroke="#22c55e" />
            <Tooltip
              contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155" }}
              formatter={(value, name) => {
                const numericValue = typeof value === "number" ? value : Number(value ?? 0);
                return name === "ordersSum"
                  ? [`${currencyFormatter.format(numericValue)} ₸`, "Сумма заказов"]
                  : [numericValue, "Количество заказов"];
              }}
            />
            <Area
              yAxisId="left"
              type="monotone"
              dataKey="ordersCount"
              stroke="#3b82f6"
              fillOpacity={1}
              fill="url(#countGradient)"
            />
            <Area
              yAxisId="right"
              type="monotone"
              dataKey="ordersSum"
              stroke="#22c55e"
              fillOpacity={1}
              fill="url(#sumGradient)"
            />
          </AreaChart>
        </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
