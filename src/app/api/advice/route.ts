import { isDiscomfortLevel, isRecord, parseAdvice } from "@/lib/validation";
import { getVerifiedUserId } from "@/lib/supabase/server";
import type { AdviceRequest } from "@/types/health";

function isAdviceRequest(value: unknown): value is AdviceRequest {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.symptoms === "string" &&
    value.symptoms.trim().length >= 3 &&
    value.symptoms.length <= 1000 &&
    (value.discomfort === undefined || isDiscomfortLevel(value.discomfort)) &&
    (value.note === undefined ||
      (typeof value.note === "string" && value.note.length <= 1000))
  );
}

function extractAdviceContent(value: unknown): string | null {
  if (!isRecord(value) || !Array.isArray(value.choices)) {
    return null;
  }

  const firstChoice: unknown = value.choices[0];
  if (!isRecord(firstChoice) || !isRecord(firstChoice.message)) {
    return null;
  }

  const content = firstChoice.message.content;
  return typeof content === "string" ? content : null;
}

export async function POST(request: Request): Promise<Response> {
  let userId: string | null;
  try {
    userId = await getVerifiedUserId();
  } catch {
    return Response.json(
      { error: "No se pudo verificar la sesión. Inténtalo más tarde." },
      { status: 503 },
    );
  }
  if (!userId) {
    return Response.json(
      { error: "Inicia sesión para continuar." },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "El cuerpo de la solicitud no es válido." },
      { status: 400 },
    );
  }

  if (!isAdviceRequest(body)) {
    return Response.json(
      { error: "Comprueba los síntomas y el nivel de malestar." },
      { status: 400 },
    );
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return Response.json(
      {
        error: "La generación de consejos no está configurada en el servidor.",
      },
      { status: 503 },
    );
  }

  let groqResponse: Response;
  try {
    groqResponse = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "openai/gpt-oss-120b",
          temperature: 0.4,
          max_tokens: 500,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content: `
Responde únicamente con un objeto JSON válido con la forma {"advice":["..."]}.

El arreglo "advice" debe contener entre 3 y 4 consejos breves, prácticos y seguros de autocuidado cotidiano, redactados en español.

Los consejos deben:
- Estar relacionados directamente con la descripción de la persona.
- Ser sencillos, realistas y aplicables a la vida cotidiana.
- Ofrecer bienestar general, sin diagnósticos, causas probables, medicamentos ni tratamientos.
- No presentarse como atención médica ni sustituir la orientación de profesionales de salud.
- Evitar recomendaciones que puedan agravar los síntomas o generar riesgos.

Si la descripción sugiere síntomas graves o un riesgo inmediato, prioriza recomendar atención médica urgente. No intentes diagnosticar ni minimizar la situación.

No inventes información sobre la persona ni sus circunstancias.
`,
            },
            {
              role: "user",
              content: JSON.stringify({
                symptoms: body.symptoms.trim(),
                note: body.note?.trim() || "",
                ...(body.discomfort !== undefined
                  ? { discomfort: body.discomfort }
                  : {}),
              }),
            },
          ],
        }),
        signal: AbortSignal.timeout(25_000),
      },
    );
  } catch {
    return Response.json(
      {
        error:
          "No se pudo conectar con el servicio de consejos. Inténtalo más tarde.",
      },
      { status: 502 },
    );
  }

  if (!groqResponse.ok) {
    console.error(
      "Groq advice request failed with status",
      groqResponse.status,
    );
    return Response.json(
      { error: "El servicio de consejos no está disponible en este momento." },
      { status: 502 },
    );
  }

  let groqData: unknown;
  try {
    groqData = await groqResponse.json();
  } catch {
    return Response.json(
      { error: "El servicio devolvió una respuesta no válida." },
      { status: 502 },
    );
  }

  const content = extractAdviceContent(groqData);
  if (!content) {
    return Response.json(
      { error: "El servicio no devolvió consejos en el formato esperado." },
      { status: 502 },
    );
  }

  let parsedContent: unknown;
  try {
    parsedContent = JSON.parse(content);
  } catch {
    return Response.json(
      { error: "El servicio devolvió consejos que no se pudieron validar." },
      { status: 502 },
    );
  }

  const advice = parseAdvice(parsedContent);
  if (!advice) {
    return Response.json(
      { error: "El servicio devolvió consejos que no se pudieron validar." },
      { status: 502 },
    );
  }

  return Response.json({ advice });
}
