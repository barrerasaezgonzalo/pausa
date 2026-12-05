import { parseHealthLogs, readHealthLogs } from "@/lib/healthStorage";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { isRecord } from "@/lib/validation";
import type { AdviceItem, AdviceStatus, HealthLog } from "@/types/health";

const COLUMNS =
  "id,user_id,symptoms,discomfort,note,advice,advice_status,created_at";
const PAGE_SIZE = 1000;
const MIGRATION_KEY_PREFIX = "pausa.health-logs.supabase-migrated.v1.";

function parseRow(value: unknown): HealthLog {
  if (
    !isRecord(value) ||
    typeof value.user_id !== "string" ||
    value.discomfort === undefined ||
    (value.note !== null && typeof value.note !== "string") ||
    !Array.isArray(value.advice)
  ) {
    throw new Error("Un registro de Supabase tiene un formato no válido.");
  }

  const [log] = parseHealthLogs(
    JSON.stringify([
      {
        id: value.id,
        createdAt: value.created_at,
        symptoms: value.symptoms,
        ...(value.note === null ? {} : { note: value.note }),
        ...(value.discomfort === null ? {} : { discomfort: value.discomfort }),
        advice: value.advice,
        adviceStatus: value.advice_status,
      },
    ]),
  );
  return log;
}

function toRow(log: HealthLog, userId: string) {
  return {
    id: log.id,
    user_id: userId,
    symptoms: log.symptoms,
    discomfort: log.discomfort ?? null,
    note: log.note ?? null,
    advice: log.advice,
    advice_status: log.adviceStatus,
    created_at: log.createdAt,
  };
}

export async function migrateLocalHealthLogs(userId: string): Promise<void> {
  const key = `${MIGRATION_KEY_PREFIX}${userId}`;
  if (window.localStorage.getItem(key) === "done") {
    return;
  }

  const logs = readHealthLogs(userId);
  const supabase = createBrowserSupabaseClient();
  for (const log of logs) {
    const { error } = await supabase
      .from("health_logs")
      .upsert(toRow(log, userId), { onConflict: "id", ignoreDuplicates: true });
    if (error) {
      throw new Error("No se pudo migrar el historial local a Supabase.");
    }

    const { data, error: readError } = await supabase
      .from("health_logs")
      .select("id")
      .eq("user_id", userId)
      .eq("id", log.id)
      .maybeSingle();
    if (readError || !data) {
      throw new Error("No se pudo verificar la migración del historial local.");
    }
  }
  window.localStorage.setItem(key, "done");
}

export async function listHealthLogs(userId: string): Promise<HealthLog[]> {
  const supabase = createBrowserSupabaseClient();
  const logs: HealthLog[] = [];
  for (let offset = 0; ;) {
    const { data, error, count } = await supabase
      .from("health_logs")
      .select(COLUMNS, { count: "exact" })
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + PAGE_SIZE - 1);
    if (error || !data || count === null) {
      throw new Error("No se pudo cargar el historial de Supabase.");
    }
    const rows: unknown[] = data;
    logs.push(...rows.map(parseRow));
    if (logs.length >= count) {
      return logs;
    }
    if (rows.length === 0) {
      throw new Error("No se pudo cargar el historial completo de Supabase.");
    }
    offset += rows.length;
  }
}

export async function insertHealthLog(
  userId: string,
  log: HealthLog,
): Promise<HealthLog> {
  const { data, error } = await createBrowserSupabaseClient()
    .from("health_logs")
    .insert(toRow(log, userId))
    .select(COLUMNS)
    .single();
  if (error || !data) {
    throw new Error("No se pudo guardar el registro en Supabase.");
  }
  return parseRow(data);
}

export async function deleteHealthLog(
  userId: string,
  logId: string,
): Promise<void> {
  const { data, error } = await createBrowserSupabaseClient()
    .from("health_logs")
    .delete()
    .eq("user_id", userId)
    .eq("id", logId)
    .select("id")
    .maybeSingle();
  if (error || !data) {
    throw new Error("No se pudo eliminar el registro de Supabase.");
  }
}

export async function updateHealthLogAdvice(
  userId: string,
  logId: string,
  update: (log: HealthLog) => {
    advice: AdviceItem[];
    adviceStatus: AdviceStatus;
  },
): Promise<HealthLog> {
  const supabase = createBrowserSupabaseClient();
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: current, error: readError } = await supabase
      .from("health_logs")
      .select(COLUMNS)
      .eq("user_id", userId)
      .eq("id", logId)
      .maybeSingle();
    if (readError || !current) {
      throw new Error("No se pudo leer el registro para actualizarlo.");
    }
    const raw: unknown = current;
    const log = parseRow(raw);
    if (!isRecord(raw)) {
      throw new Error("El registro de Supabase tiene un formato no válido.");
    }
    const next = update(log);
    const { data, error } = await supabase
      .from("health_logs")
      .update({ advice: next.advice, advice_status: next.adviceStatus })
      .eq("user_id", userId)
      .eq("id", logId)
      .eq("advice_status", log.adviceStatus)
      .eq("advice", JSON.stringify(raw.advice))
      .select(COLUMNS)
      .maybeSingle();
    if (error) {
      throw new Error("No se pudieron guardar los consejos en Supabase.");
    }
    if (data) {
      return parseRow(data);
    }
  }
  throw new Error("El registro cambió en otra sesión. Inténtalo de nuevo.");
}
