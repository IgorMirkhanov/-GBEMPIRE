import dotenv from "dotenv";
import axios from "axios";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { MockOrder } from "../types";

// Сначала загружаем локальные переменные проекта, затем общий .env при наличии.
dotenv.config({ path: ".env.local" });
dotenv.config();

const retailCrmApiUrl = process.env.RETAILCRM_API_URL;
const retailCrmApiKey = process.env.RETAILCRM_API_KEY;

if (!retailCrmApiUrl || !retailCrmApiKey) {
  throw new Error("Не заданы RETAILCRM_API_URL или RETAILCRM_API_KEY.");
}

interface RetailCrmOrderPayload {
  number: string;
  externalId: string;
  status: string;
  createdAt: string;
  customer: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
  };
  items: Array<{
    productName: string;
    quantity: number;
    initialPrice: number;
  }>;
  delivery?: MockOrder["delivery"];
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const formatRetailCrmDate = (date: Date): string => {
  const pad = (value: number) => value.toString().padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(
    date.getMinutes()
  )}:${pad(date.getSeconds())}`;
};

async function loadMockOrders(): Promise<MockOrder[]> {
  const inputFilePath = process.argv[2];
  const filePath = inputFilePath
    ? path.resolve(inputFilePath)
    : path.resolve(process.cwd(), "mock_orders.json");

  let rawData: string;
  try {
    rawData = await readFile(filePath, "utf-8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new Error(
        `Файл с тестовыми заказами не найден: ${filePath}. ` +
          "Репозиторий уже содержит пример в mock_orders.json — запускайте скрипт из корня проекта, " +
          "либо укажите свой файл: npm run upload -- ./path/to/orders.json"
      );
    }
    throw error;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawData);
  } catch {
    throw new Error(`Файл ${filePath} содержит некорректный JSON.`);
  }

  if (!Array.isArray(parsed)) {
    throw new Error(`Файл ${filePath} должен содержать массив заказов (MockOrder[]).`);
  }

  return parsed as MockOrder[];
}

async function uploadOrders() {
  const mockOrders = await loadMockOrders();
  let successCount = 0;
  let errorCount = 0;

  for (let index = 0; index < mockOrders.length; index += 1) {
    const sourceOrder = mockOrders[index];
    const orderNumber = `${10000 + index}`;
    const payload: RetailCrmOrderPayload = {
      number: orderNumber,
      externalId: `mock-${Date.now()}-${index + 1}`,
      status: sourceOrder.status ?? "new",
      createdAt: formatRetailCrmDate(new Date(Date.now() - index * 60_000)),
      customer: {
        firstName: sourceOrder.firstName,
        lastName: sourceOrder.lastName,
        email: sourceOrder.email,
        phone: sourceOrder.phone,
      },
      items: sourceOrder.items.map((item) => ({
        productName: item.productName,
        quantity: item.quantity,
        initialPrice: item.initialPrice,
      })),
      delivery: sourceOrder.delivery,
    };

    try {
      const url = `${retailCrmApiUrl}/api/v5/orders/create`;
      const body = new URLSearchParams({
        order: JSON.stringify(payload),
      }).toString();

      await axios.post(url, body, {
        params: { apiKey: retailCrmApiKey },
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
      });

      successCount += 1;
      console.log(`Загружен заказ ${index + 1}/${mockOrders.length}: #${orderNumber}`);
    } catch (error) {
      errorCount += 1;
      const message = error instanceof Error ? error.message : "Неизвестная ошибка";
      if (axios.isAxiosError(error) && error.response?.data) {
        console.error(
          `Ошибка загрузки заказа #${orderNumber}: ${message}. Детали API: ${JSON.stringify(error.response.data)}`
        );
      } else {
        console.error(`Ошибка загрузки заказа #${orderNumber}: ${message}`);
      }
    }

    await sleep(300);
  }

  console.log(`Готово. Успешно: ${successCount}. Ошибок: ${errorCount}.`);
}

uploadOrders().catch((error) => {
  const message = error instanceof Error ? error.message : "Неизвестная ошибка";
  console.error(`Критическая ошибка upload-to-retailcrm: ${message}`);
  process.exit(1);
});
