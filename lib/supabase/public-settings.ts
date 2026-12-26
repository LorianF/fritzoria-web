import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  DEFAULT_STORE_SETTINGS,
  resolveStoreSettings,
} from "../store/contact";
import type { StoreSettings } from "../store/types";

export const loadPublicStoreSettings = cache(async (): Promise<StoreSettings> => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return DEFAULT_STORE_SETTINGS;
  try {
    const db = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await db
      .from("store_settings")
      .select("key,value")
      .abortSignal(AbortSignal.timeout(5000));
    if (error || !Array.isArray(data)) return DEFAULT_STORE_SETTINGS;
    const map: Record<string, string> = {};
    for (const row of data as { key: string; value: string }[]) {
      if (row?.key && typeof row.value === "string") {
        map[row.key] = row.value;
      }
    }
    return resolveStoreSettings(map);
  } catch {
    return DEFAULT_STORE_SETTINGS;
  }
});
