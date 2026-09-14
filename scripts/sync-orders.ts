import dotenv from "dotenv";
import axios from "axios";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { createServiceClient } from "../lib/supabase";

dotenv.config({ path: ".env.local" });
dotenv.config();

export interface RetailCrmOrder {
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

export interface RetailCrmResponse {
  orders: RetailCrmOrder[];
  pagination?: {
    currentPage?: number;
    totalPageCount?: number;
  };
}

export interface UpsertOrder {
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

/**
 * Maps a RetailCRM order to the shape stored in Supabase. `crm_id` is the
 * upsert conflict key (see supabase/schema.sql: `crm_id integer unique`), so
 * re-syncing the same RetailCRM order — including duplicate webhook
 * deliveries — updates the existing row instead of creating a duplicate.
 */
export function mapRetailCrmOrder(order: RetailCrmOrder): UpsertOrder {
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
}

export interface SyncOrdersOptions {
  apiUrl?: string;
  apiKey?: string;
}

/**
 * Pulls all orders from RetailCRM and upserts them into Supabase, page by
 * page. A RetailCRM request failure stops pagination and reports how much
 * was synced so far instead of crashing the whole run; a Supabase write
 * failure is treated as fatal since it means already-fetched data was lost.
 */
export async function syncOrders(options: SyncOrdersOptions = {}): Promise<number> {
  const retailCrmApiUrl = options.apiUrl ?? process.env.RETAILCRM_API_URL;
  const retailCrmApiKey = options.apiKey ?? process.env.RETAILCRM_API_KEY;

  if (!retailCrmApiUrl || !retailCrmApiKey) {
    throw new Error("Не заданы RETAILCRM_API_URL или RETAILCRM_API_KEY.");
  }

  const supabase = createServiceClient();
  let page = 1;
  let totalSynced = 0;

  while (true) {
    let response;
    try {
      response = await axios.get<RetailCrmResponse>(`${retailCrmApiUrl}/api/v5/orders`, {
        params: {
          apiKey: retailCrmApiKey,
          limit: 100,
          page,
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Неизвестная ошибка";
      console.error(
        `Ошибка запроса к RetailCRM (страница ${page}): ${message}. Синхронизация остановлена, сохранено ${totalSynced} заказов.`
      );
      break;
    }

    const orders = response.data.orders ?? [];

    if (orders.length === 0) {
      break;
    }

    const mappedOrders: UpsertOrder[] = orders.map(mapRetailCrmOrder);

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
  return totalSynced;
}

const isMainModule = (() => {
  if (!process.argv[1]) return false;
  try {
    return fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
  } catch {
    return false;
  }
})();

if (isMainModule) {
  syncOrders().catch((error) => {
    const message = error instanceof Error ? error.message : "Неизвестная ошибка";
    console.error(`Критическая ошибка sync-orders: ${message}`);
    process.exit(1);
  });
}
