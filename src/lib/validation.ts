import type { DiscomfortLevel } from "@/types/health";

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isDiscomfortLevel(value: unknown): value is DiscomfortLevel {
  return (
    value === 1 || value === 2 || value === 3 || value === 4 || value === 5
  );
}

export function parseAdvice(value: unknown): string[] | null {
  if (!isRecord(value) || !Array.isArray(value.advice)) {
    return null;
  }

  const items: unknown[] = value.advice;
  const advice = items.filter(
    (item: unknown): item is string =>
      typeof item === "string" && item.trim().length > 0 && item.length <= 240,
  );

  if (
    advice.length !== items.length ||
    advice.length < 3 ||
    advice.length > 4
  ) {
    return null;
  }

  return advice.map((item) => item.trim());
}
