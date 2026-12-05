import { parseAdvice } from "@/lib/validation";
import type { AdviceRequest } from "@/types/health";

export async function requestAdvice(input: AdviceRequest): Promise<string[]> {
  const response = await fetch("/api/advice", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      symptoms: input.symptoms,
      ...(input.note ? { note: input.note } : {}),
      ...(input.discomfort !== undefined
        ? { discomfort: input.discomfort }
        : {}),
    }),
  });
  const result: unknown = await response.json();

  if (!response.ok) {
    const message =
      typeof result === "object" &&
      result !== null &&
      "error" in result &&
      typeof result.error === "string"
        ? result.error
        : "No se pudieron generar las recomendaciones.";
    throw new Error(message);
  }

  const advice = parseAdvice(result);
  if (!advice) {
    throw new Error("La respuesta no tiene un formato válido.");
  }

  return advice;
}
