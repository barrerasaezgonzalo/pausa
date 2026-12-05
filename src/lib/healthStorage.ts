import { isDiscomfortLevel, isRecord } from "@/lib/validation";
import type { AdviceItem, HealthLog } from "@/types/health";

const STORAGE_KEY_PREFIX = "pausa.health-logs.v1.";

interface StoredAdviceItem {
  id: string;
  text: string;
  completed: boolean;
  unable?: boolean;
}

function isAdviceItem(value: unknown): value is StoredAdviceItem {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.text === "string" &&
    typeof value.completed === "boolean" &&
    (value.unable === undefined || typeof value.unable === "boolean")
  );
}

function parseHealthLog(value: unknown): HealthLog | null {
  if (!isRecord(value)) {
    return null;
  }

  const adviceStatus = value.adviceStatus;
  if (
    typeof value.id !== "string" ||
    typeof value.createdAt !== "string" ||
    typeof value.symptoms !== "string" ||
    (value.note !== undefined && typeof value.note !== "string") ||
    (value.discomfort !== undefined && !isDiscomfortLevel(value.discomfort)) ||
    !Array.isArray(value.advice) ||
    !value.advice.every(isAdviceItem) ||
    (adviceStatus !== "pending" &&
      adviceStatus !== "ready" &&
      adviceStatus !== "failed")
  ) {
    return null;
  }

  const advice: AdviceItem[] = value.advice.map((item) => ({
    id: item.id,
    text: item.text,
    completed: item.completed,
    unable: item.unable === true,
  }));

  return {
    id: value.id,
    createdAt: value.createdAt,
    symptoms: value.symptoms,
    ...(typeof value.note === "string" ? { note: value.note } : {}),
    ...(isDiscomfortLevel(value.discomfort)
      ? { discomfort: value.discomfort }
      : {}),
    advice,
    adviceStatus,
  };
}

export function parseHealthLogs(raw: string): HealthLog[] {
  const parsed: unknown = JSON.parse(raw);

  if (!Array.isArray(parsed)) {
    throw new Error("El historial guardado tiene un formato no válido.");
  }

  const entries: unknown[] = parsed;
  const logs = entries.map((item) => parseHealthLog(item));

  if (logs.some((log) => log === null)) {
    throw new Error("El historial guardado tiene un formato no válido.");
  }

  return logs.filter((log): log is HealthLog => log !== null);
}

export function readHealthLogs(userId: string): HealthLog[] {
  const raw =
    window.localStorage.getItem(`${STORAGE_KEY_PREFIX}${userId}`) ?? "[]";
  return parseHealthLogs(raw);
}
