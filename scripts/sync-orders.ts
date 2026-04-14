import dotenv from "dotenv";
import axios from "axios";
import { createServiceClient } from "../lib/supabase";

dotenv.config({ path: ".env.local" });
dotenv.config();

const retailCrmApiUrl = process.env.RETAILCRM_API_URL;
const retailCrmApiKey = process.env.RETAILCRM_API_KEY;

if (!retailCrmApiUrl || !retailCrmApiKey) {
  throw new Error("Не заданы RETAILCRM_API_URL или RETAILCRM_API_KEY.");
}

interface RetailCrmOrder {
  id: number;
  number: string;
  externalId?: string;
  status?: string;
  createdAt: string;
  updatedAt: string;
  summ?: number;
  totalSumm?: number;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  customer?: {
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
  };
  contact?: {
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
  };
  delivery?: {
    address?: {
      city?: string;
    };
  };
  items?: Array<{ quantity?: number }>;
}

interface RetailCrmResponse {
  orders: RetailCrmOrder[];
  pagination?: {
    currentPage?: number;
    totalPageCount?: number;
  };
}

interface UpsertOrder {
  crm_id: number;
  order_number: string;
  external_id: string | null;
  status: string;
  created_at_crm: string;
  updated_at_crm: string;
  total_sum: number;
  customer_name: string | null;
  customer_email: string | null;
  customer_phone: string | null;
  city: string | null;
  items_count: number;
  synced_at: string;
}

async function syncOrders() {
  const supabase = createServiceClient();
  let page = 1;
  let totalSynced = 0;

  while (true) {
    const response = await axios.get<RetailCrmResponse>(`${retailCrmApiUrl}/api/v5/orders`, {
      params: {
        apiKey: retailCrmApiKey,
        limit: 100,
        page,
      },
    });

    const orders = response.data.orders ?? [];

    if (orders.length === 0) {
      break;
    }

    const mappedOrders: UpsertOrder[] = orders.map((order) => {
      const firstName = (order.customer?.firstName ?? order.contact?.firstName ?? order.firstName ?? "").trim();
      const lastName = (order.customer?.lastName ?? order.contact?.lastName ?? order.lastName ?? "").trim();
      const fullName = `${firstName} ${lastName}`.trim();
      const customerEmail = order.customer?.email ?? order.contact?.email ?? order.email ?? null;
      const customerPhone = order.customer?.phone ?? order.contact?.phone ?? order.phone ?? null;

      return {
        crm_id: order.id,
        order_number: order.number,
        external_id: order.externalId ?? null,
        status: order.status ?? "new",
        created_at_crm: order.createdAt ?? new Date().toISOString(),
        updated_at_crm: order.updatedAt ?? order.createdAt ?? new Date().toISOString(),
        total_sum: Number(order.summ ?? order.totalSumm ?? 0),
        customer_name: fullName || null,
        customer_email: customerEmail,
        customer_phone: customerPhone,
        city: order.delivery?.address?.city ?? null,
        items_count: order.items?.length ?? 0,
        synced_at: new Date().toISOString(),
      };
    });

    const { error } = await supabase.from("orders").upsert(mappedOrders, { onConflict: "crm_id" });
    if (error) {
      throw new Error(`Ошибка upsert в Supabase: ${error.message}`);
    }

    totalSynced += mappedOrders.length;
    console.log(`Обработана страница ${page}, синхронизировано ${totalSynced} заказов.`);

    const totalPages = response.data.pagination?.totalPageCount ?? page;
    if (page >= totalPages) {
      break;
    }

    page += 1;
  }

  console.log(`Синхронизировано ${totalSynced} заказов`);
}

syncOrders().catch((error) => {
  const message = error instanceof Error ? error.message : "Неизвестная ошибка";
  console.error(`Критическая ошибка sync-orders: ${message}`);
  process.exit(1);
});
