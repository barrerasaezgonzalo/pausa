"use client";

import { useState } from "react";
import { CircleCheck, CircleOff } from "lucide-react";
import type { HealthLog } from "@/types/health";

interface AdviceChecklistProps {
  log: HealthLog | null;
  pendingIsActive?: boolean;
  onToggle: (logId: string, adviceId: string, completed: boolean) => void;
  onMarkUnable: (logId: string, adviceId: string, unable: boolean) => void;
  onRetry: (log: HealthLog) => Promise<void>;
}

export default function AdviceChecklist({
  log,
  pendingIsActive = false,
  onToggle,
  onMarkUnable,
  onRetry,
}: AdviceChecklistProps) {
  const [isRetrying, setIsRetrying] = useState(false);

  async function handleRetry() {
    if (!log) {
      return;
    }

    setIsRetrying(true);
    try {
      await onRetry(log);
    } finally {
      setIsRetrying(false);
    }
  }

  if (!log) {
    return (
      <section className="px-4 py-3 sm:px-5">
        <h2 className="text-sm font-semibold text-cyan-800">
          Recomendaciones AI
        </h2>
        <p className="mt-1 text-xs leading-5 text-slate-500">
          Aparecerán aquí después de guardar tu registro.
        </p>
      </section>
    );
  }

  const completedCount = log.advice.filter((item) => item.completed).length;
  const retryablePending = log.adviceStatus === "pending" && !pendingIsActive;

  return (
    <section className="min-w-0 px-4 py-3 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <h2 className="text-sm font-semibold text-cyan-800">
          Recomendaciones AI
        </h2>
        {log.adviceStatus === "ready" && (
          <span className="rounded-full bg-cyan-50 px-2.5 py-1 text-xs font-semibold text-cyan-800">
            {completedCount}/{log.advice.length} completados
          </span>
        )}
      </div>

      {log.adviceStatus === "pending" && pendingIsActive && (
        <div
          role="status"
          className="mt-4 rounded-lg bg-cyan-50 p-4 text-sm leading-5 text-cyan-900"
        >
          <span className="mb-2 block size-4 animate-spin rounded-full border-2 border-cyan-200 border-t-cyan-700" />
          Estamos preparando ideas para ti...
        </div>
      )}

      {(log.adviceStatus === "failed" || retryablePending) && (
        <div className="mt-4 rounded-lg border border-orange-200 bg-orange-50/60 p-4">
          <p className="text-sm leading-5 text-slate-700">
            {retryablePending
              ? "La solicitud puede seguir en curso en otra pestaña. Si se interrumpió, puedes volver a intentarlo."
              : "No fue posible obtener consejos esta vez. Tu registro está guardado."}
          </p>
          <button
            type="button"
            onClick={handleRetry}
            disabled={isRetrying}
            className="mt-3 cursor-pointer rounded-lg bg-orange-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isRetrying ? "Intentando..." : "Volver a intentar"}
          </button>
        </div>
      )}

      {log.adviceStatus === "ready" && (
        <ul className="mt-1 space-y-1">
          {log.advice.map((item) => (
            <li
              key={item.id}
              className={`flex items-start gap-0.5 rounded-lg border px-1.5 py-1.5 transition ${
                item.completed
                  ? "border-cyan-100 bg-cyan-50/60"
                  : item.unable
                    ? "border-orange-200 bg-orange-50/50"
                    : "border-slate-100 bg-white"
              }`}
            >
              <label className="relative flex size-7 shrink-0 cursor-pointer items-center justify-center">
                <input
                  id={`advice-${item.id}`}
                  type="checkbox"
                  checked={item.completed}
                  onChange={(event) =>
                    onToggle(log.id, item.id, event.target.checked)
                  }
                  className="peer sr-only"
                />
                <span
                  className={`flex size-7 items-center justify-center rounded-md transition peer-focus-visible:outline-2 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-cyan-700 ${
                    item.completed
                      ? "bg-cyan-100 text-cyan-800"
                      : "text-slate-500 hover:bg-cyan-50 hover:text-cyan-700"
                  }`}
                >
                  <CircleCheck aria-hidden="true" className="size-5" />
                </span>
              </label>
              <button
                type="button"
                aria-pressed={item.unable}
                aria-label={`No pude hacerlo: ${item.text}`}
                title="No pude hacerlo"
                onClick={() => onMarkUnable(log.id, item.id, !item.unable)}
                className={`flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-orange-700 ${
                  item.unable
                    ? "bg-orange-100 text-orange-800"
                    : "text-slate-500 hover:bg-orange-50 hover:text-orange-700"
                }`}
              >
                <CircleOff aria-hidden="true" className="size-4.5" />
              </button>
              <label
                htmlFor={`advice-${item.id}`}
                className={`min-w-0 cursor-pointer py-1 text-sm leading-5 ${
                  item.completed
                    ? "text-slate-400 line-through"
                    : "text-slate-700"
                }`}
              >
                {item.text}
              </label>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
