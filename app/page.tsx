import { OrdersChart } from "@/components/OrdersChart";
import { OrdersTable } from "@/components/OrdersTable";
import { StatsCards } from "@/components/StatsCards";
import { supabase } from "@/lib/supabase";
import { DashboardOrder } from "@/types";

async function getOrders(): Promise<DashboardOrder[]> {
  try {
    const { data, error } = await supabase
      .from("orders")
      .select("*")
      .order("created_at_crm", { ascending: false })
      .limit(500);

    if (error) {
      throw new Error(`Ошибка загрузки заказов: ${error.message}`);
    }

    return (data ?? []) as DashboardOrder[];
  } catch {
    return [];
  }
}

export default async function Page() {
  const orders = await getOrders();

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-6 px-4 py-8 md:px-6">
      <header>
        <h1 className="text-3xl font-bold text-white">GBC Analytics Dashboard</h1>
        <p className="mt-1 text-slate-300">RetailCRM → Supabase → Next.js</p>
      </header>

      <StatsCards orders={orders} />
      <OrdersChart orders={orders} />
      <OrdersTable orders={orders} />
    </main>
  );
}
