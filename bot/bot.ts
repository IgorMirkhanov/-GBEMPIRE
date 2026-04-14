import dotenv from "dotenv";
import { Telegraf } from "telegraf";
import { createServiceClient } from "../lib/supabase";
import { DashboardOrder } from "../types";

dotenv.config({ path: ".env.local" });
dotenv.config();

const telegramBotToken = process.env.TELEGRAM_BOT_TOKEN;
const telegramChatId = process.env.TELEGRAM_CHAT_ID;
const threshold = Number(process.env.ORDER_AMOUNT_THRESHOLD ?? "50000");

if (!telegramBotToken || !telegramChatId) {
  throw new Error("Не заданы TELEGRAM_BOT_TOKEN или TELEGRAM_CHAT_ID.");
}

const bot = new Telegraf(telegramBotToken);
const targetChatId: string = telegramChatId;
const supabase = createServiceClient();
let lastCheckTime = new Date().toISOString();
const notifiedOrderIds = new Set<number>();

const formatCurrency = (amount: number) =>
  `${Math.round(amount).toLocaleString("ru-RU").replaceAll(",", " ")} ₸`;

async function initializeCursor() {
  try {
    const { data, error } = await supabase
      .from("orders")
      .select("created_at_crm")
      .order("created_at_crm", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      throw new Error(error.message);
    }

    if (data?.created_at_crm) {
      lastCheckTime = data.created_at_crm;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Неизвестная ошибка";
    console.error(`Ошибка инициализации курсора бота: ${message}`);
  }
}

async function notifyLargeOrders() {
  try {
    const { data, error } = await supabase
      .from("orders")
      .select("*")
      .gt("created_at_crm", lastCheckTime)
      .gt("total_sum", threshold)
      .order("created_at_crm", { ascending: true });

    if (error) {
      throw new Error(error.message);
    }

    const orders = (data ?? []) as DashboardOrder[];
    let newestCreatedAt = lastCheckTime;

    for (const order of orders) {
      // Защита от дублей в рамках текущего процесса бота.
      if (notifiedOrderIds.has(order.crm_id)) {
        continue;
      }

      const text = [
        "🔔 Крупный заказ!",
        `📦 Заказ #${order.order_number}`,
        `💰 Сумма: ${formatCurrency(Number(order.total_sum || 0))}`,
        `👤 Клиент: ${order.customer_name ?? order.customer_email ?? order.customer_phone ?? "Не указан"}`,
        `📍 Город: ${order.city ?? "Не указан"}`,
        `📅 Дата: ${new Date(order.created_at_crm).toLocaleDateString("ru-RU")}`,
      ].join("\n");

      await bot.telegram.sendMessage(targetChatId, text);
      notifiedOrderIds.add(order.crm_id);

      if (new Date(order.created_at_crm).getTime() > new Date(newestCreatedAt).getTime()) {
        newestCreatedAt = order.created_at_crm;
      }
    }

    // Сдвигаем курсор по максимальной дате обработанного заказа, чтобы не ловить повторы.
    if (orders.length > 0) {
      lastCheckTime = newestCreatedAt;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Неизвестная ошибка";
    console.error(`Ошибка отправки уведомлений: ${message}`);
  }
}

bot.start(async (ctx) => {
  await ctx.reply("Привет! Я бот мониторинга заказов. Используй /stats для статистики.");
});

bot.command("stats", async (ctx) => {
  try {
    const { data, error } = await supabase.from("orders").select("total_sum");
    if (error) {
      throw new Error(error.message);
    }

    const totalOrders = data?.length ?? 0;
    const totalRevenue = (data ?? []).reduce((sum, item) => sum + Number(item.total_sum || 0), 0);

    await ctx.reply(
      `📊 Статистика:\n` +
        `Всего заказов: ${totalOrders.toLocaleString("ru-RU")}\n` +
        `Общая сумма: ${formatCurrency(totalRevenue)}`
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Неизвестная ошибка";
    await ctx.reply(`Не удалось получить статистику: ${message}`);
  }
});

initializeCursor();

bot
  .launch()
  .then(() => {
    console.log("Telegram-бот запущен в polling режиме.");
  })
  .catch((error) => {
    const message = error instanceof Error ? error.message : "Неизвестная ошибка";
    console.error(`Ошибка запуска бота: ${message}`);
    process.exit(1);
  });

setInterval(() => {
  void notifyLargeOrders();
}, 60_000);

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
