import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { cacheLife, cacheTag } from "next/cache";
import type { ChapterHierarchyData } from "@/data/hierarchy";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  getDefaultHierarchyData,
  normalizeHierarchyData,
} from "@/lib/hierarchy-config-types";

export const HIERARCHY_CONFIG_TAG = "hierarchy-config";
const SITE_CONFIG_KEY = "hierarchy";
const LOCAL_CONFIG_PATH = path.join(
  process.cwd(),
  ".data",
  "hierarchy-config.json"
);

async function readLocalHierarchyConfig(): Promise<ChapterHierarchyData | null> {
  try {
    const raw = await readFile(LOCAL_CONFIG_PATH, "utf8");
    return normalizeHierarchyData(JSON.parse(raw));
  } catch {
    return null;
  }
}

async function writeLocalHierarchyConfig(
  data: ChapterHierarchyData
): Promise<void> {
  await mkdir(path.dirname(LOCAL_CONFIG_PATH), { recursive: true });
  await writeFile(LOCAL_CONFIG_PATH, JSON.stringify(data, null, 2), "utf8");
}

/**
 * Uncached direct read from Supabase (or local fallback), used by Admin API.
 */
export async function getHierarchyDataUncached(): Promise<{
  data: ChapterHierarchyData;
  storageBackend: "supabase" | "local" | "default";
}> {
  const supabase = getSupabaseAdmin();

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("site_configs")
        .select("data")
        .eq("key", SITE_CONFIG_KEY)
        .maybeSingle();

      if (error) {
        console.error("[hierarchy-config] Supabase read error:", error);
      } else if (data?.data) {
        return {
          data: normalizeHierarchyData(data.data),
          storageBackend: "supabase",
        };
      } else {
        return {
          data: getDefaultHierarchyData(),
          storageBackend: "supabase",
        };
      }
    } catch (err) {
      console.error("[hierarchy-config] Supabase exception:", err);
    }
  }

  const local = await readLocalHierarchyConfig();
  if (local) {
    return { data: local, storageBackend: "local" };
  }

  return { data: getDefaultHierarchyData(), storageBackend: "default" };
}

/**
 * Cached chapter hierarchy for Server Components (`/`, `/hierarchy`, `/contact`, `/join`).
 * Invalidated immediately when an admin saves member updates in `/admin/members`.
 */
export async function getHierarchyData(): Promise<ChapterHierarchyData> {
  "use cache";
  cacheTag(HIERARCHY_CONFIG_TAG);
  cacheLife("minutes");

  const { data } = await getHierarchyDataUncached();
  return data;
}

export async function saveHierarchyData(
  input: unknown,
  updatedBy: string
): Promise<{
  data: ChapterHierarchyData;
  storageBackend: "supabase" | "local";
}> {
  const normalized = normalizeHierarchyData(input);
  const supabase = getSupabaseAdmin();

  if (supabase) {
    const { error } = await supabase.from("site_configs").upsert(
      {
        key: SITE_CONFIG_KEY,
        data: normalized,
        updated_by: updatedBy,
      },
      { onConflict: "key" }
    );

    if (error) {
      console.error("[hierarchy-config] Supabase upsert error:", error);
      throw new Error("Could not save chapter roster to Supabase.");
    }

    return { data: normalized, storageBackend: "supabase" };
  }

  await writeLocalHierarchyConfig(normalized);
  return { data: normalized, storageBackend: "local" };
}
