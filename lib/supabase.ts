import { createClient } from "@supabase/supabase-js";

const requireEnv = (key: string): string => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Отсутствует переменная окружения ${key}.`);
  }
  return value;
};

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://placeholder.supabase.co",
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    "placeholder-publishable-key"
);

export const createServiceClient = () => {
  const projectUrl = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
  const serviceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!serviceKey) {
    throw new Error("Отсутствует SUPABASE_SERVICE_ROLE_KEY или публичный ключ Supabase.");
  }

  return createClient(projectUrl, serviceKey);
};
