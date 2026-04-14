export type OrderStatus = "new" | "complete" | "cancel" | string;

export interface DashboardOrder {
  id: number;
  crm_id: number;
  order_number: string;
  external_id: string | null;
  status: OrderStatus;
  created_at_crm: string;
  updated_at_crm: string;
  total_sum: number;
  customer_name: string | null;
  customer_email: string | null;
  customer_phone: string | null;
  city: string | null;
  items_count: number;
  synced_at: string | null;
}

export interface MockOrderItem {
  productName: string;
  quantity: number;
  initialPrice: number;
}

export interface MockOrder {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  status: string;
  items: MockOrderItem[];
  delivery?: {
    address?: {
      city?: string;
      text?: string;
    };
  };
}
