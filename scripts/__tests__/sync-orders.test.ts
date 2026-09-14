import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("axios", () => ({
  default: {
    get: vi.fn(),
  },
}));

vi.mock("../../lib/supabase", () => ({
  createServiceClient: vi.fn(),
}));

import axios from "axios";
import { createServiceClient } from "../../lib/supabase";
import { mapRetailCrmOrder, syncOrders, type RetailCrmOrder } from "../sync-orders";

const getMock = vi.mocked(axios.get);
const createServiceClientMock = vi.mocked(createServiceClient);

function makeOrder(overrides: Partial<RetailCrmOrder> = {}): RetailCrmOrder {
  return {
    id: 1,
    number: "1000",
    externalId: "ext-1",
    status: "new",
    createdAt: "2024-01-01 10:00:00",
    updatedAt: "2024-01-01 10:00:00",
    summ: 1500,
    customer: { firstName: "Иван", lastName: "Петров", email: "ivan@example.com", phone: "+70000000000" },
    delivery: { address: { city: "Москва" } },
    items: [{ quantity: 2 }],
    ...overrides,
  };
}

describe("mapRetailCrmOrder", () => {
  it("maps RetailCRM fields to the Supabase row shape", () => {
    const mapped = mapRetailCrmOrder(makeOrder());

    expect(mapped.crm_id).toBe(1);
    expect(mapped.order_number).toBe("1000");
    expect(mapped.customer_name).toBe("Иван Петров");
    expect(mapped.total_sum).toBe(1500);
    expect(mapped.city).toBe("Москва");
    expect(mapped.items_count).toBe(1);
  });

  it("falls back to createdAt when updatedAt is missing", () => {
    const order = makeOrder({ updatedAt: undefined as unknown as string });
    const mapped = mapRetailCrmOrder(order);
    expect(mapped.updated_at_crm).toBe(order.createdAt);
  });
});

describe("syncOrders", () => {
  let upsertMock: ReturnType<typeof vi.fn>;
  let fromMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    upsertMock = vi.fn().mockResolvedValue({ error: null });
    fromMock = vi.fn().mockReturnValue({ upsert: upsertMock });
    createServiceClientMock.mockReturnValue({ from: fromMock } as unknown as ReturnType<typeof createServiceClient>);
    getMock.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("throws when RetailCRM credentials are missing", async () => {
    await expect(syncOrders({ apiUrl: undefined, apiKey: undefined })).rejects.toThrow(
      /RETAILCRM_API_URL/
    );
  });

  it("upserts newly fetched orders using crm_id as the conflict key", async () => {
    getMock.mockResolvedValueOnce({
      data: { orders: [makeOrder({ id: 1 }), makeOrder({ id: 2 })], pagination: { totalPageCount: 1 } },
    });

    const total = await syncOrders({ apiUrl: "https://crm.test", apiKey: "key" });

    expect(total).toBe(2);
    expect(fromMock).toHaveBeenCalledWith("orders");
    expect(upsertMock).toHaveBeenCalledTimes(1);
    const [rows, options] = upsertMock.mock.calls[0];
    expect(options).toEqual({ onConflict: "crm_id" });
    expect(rows).toHaveLength(2);
    expect(rows.map((r: { crm_id: number }) => r.crm_id)).toEqual([1, 2]);
  });

  it("re-syncing the same crm_id updates the row instead of creating a duplicate", async () => {
    // First sync: order #1 is "new".
    getMock.mockResolvedValueOnce({
      data: { orders: [makeOrder({ id: 42, status: "new" })], pagination: { totalPageCount: 1 } },
    });
    await syncOrders({ apiUrl: "https://crm.test", apiKey: "key" });
    const firstRow = upsertMock.mock.calls[0][0][0];

    // RetailCRM re-delivers the same order later with an updated status
    // (e.g. a duplicate webhook, or a later poll of the same order).
    getMock.mockResolvedValueOnce({
      data: { orders: [makeOrder({ id: 42, status: "complete" })], pagination: { totalPageCount: 1 } },
    });
    await syncOrders({ apiUrl: "https://crm.test", apiKey: "key" });
    const secondRow = upsertMock.mock.calls[1][0][0];

    // Same conflict key both times, so Supabase updates the existing row
    // rather than inserting a second one.
    expect(secondRow.crm_id).toBe(firstRow.crm_id);
    expect(upsertMock.mock.calls[1][1]).toEqual({ onConflict: "crm_id" });
    expect(firstRow.status).toBe("new");
    expect(secondRow.status).toBe("complete");
  });

  it("paginates until RetailCRM reports no more pages", async () => {
    getMock
      .mockResolvedValueOnce({
        data: { orders: [makeOrder({ id: 1 })], pagination: { totalPageCount: 2 } },
      })
      .mockResolvedValueOnce({
        data: { orders: [makeOrder({ id: 2 })], pagination: { totalPageCount: 2 } },
      });

    const total = await syncOrders({ apiUrl: "https://crm.test", apiKey: "key" });

    expect(total).toBe(2);
    expect(getMock).toHaveBeenCalledTimes(2);
    expect(upsertMock).toHaveBeenCalledTimes(2);
  });

  it("stops without crashing when a RetailCRM request fails mid-sync", async () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    getMock
      .mockResolvedValueOnce({
        data: { orders: [makeOrder({ id: 1 })], pagination: { totalPageCount: 2 } },
      })
      .mockRejectedValueOnce(new Error("RetailCRM 503"));

    const total = await expect(syncOrders({ apiUrl: "https://crm.test", apiKey: "key" })).resolves.toBe(1);

    expect(upsertMock).toHaveBeenCalledTimes(1);
    expect(consoleErrorSpy).toHaveBeenCalledWith(expect.stringContaining("RetailCRM 503"));
    void total;
  });

  it("treats a Supabase write failure as fatal since already-fetched data would be lost", async () => {
    upsertMock.mockResolvedValueOnce({ error: { message: "connection refused" } });
    getMock.mockResolvedValueOnce({
      data: { orders: [makeOrder({ id: 1 })], pagination: { totalPageCount: 1 } },
    });

    await expect(syncOrders({ apiUrl: "https://crm.test", apiKey: "key" })).rejects.toThrow(
      /connection refused/
    );
  });
});
