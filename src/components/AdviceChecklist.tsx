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
    return null;
  }

  const completedCount = log.advice.filter((item) => item.completed).length;
  const retryablePending = log.adviceStatus === "pending" && !pendingIsActive;

  return (
    <section className="min-w-0  py-3">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <h2 className="text-xs font-bold uppercase tracking-wider text-teal-800">
          Recomendaciones AI
        </h2>
        {log.adviceStatus === "ready" && (
          <span className="rounded-lg border border-teal-200/70 bg-white px-2.5 py-0.5 text-xs font-semibold text-teal-700">
            {completedCount}/{log.advice.length} completados
          </span>
        )}
      </div>

      {log.adviceStatus === "pending" && pendingIsActive && (
        <div
          role="status"
          className="mt-4 rounded-2xl border border-teal-100/80 bg-teal-50/50 p-4 text-sm leading-5 text-teal-900 sm:p-5"
        >
          <span className="mb-2 block size-4 animate-spin rounded-full border-2 border-teal-200 border-t-teal-700" />
          Estamos preparando ideas para ti...
        </div>
      )}

      {(log.adviceStatus === "failed" || retryablePending) && (
        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
          <p className="text-sm leading-5 text-slate-700">
            {retryablePending
              ? "La solicitud puede seguir en curso en otra pestaña. Si se interrumpió, puedes volver a intentarlo."
              : "No fue posible obtener consejos esta vez. Tu registro está guardado."}
          </p>
          <button
            type="button"
            onClick={handleRetry}
            disabled={isRetrying}
            className="mt-3 cursor-pointer rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isRetrying ? "Intentando..." : "Volver a intentar"}
          </button>
        </div>
      )}

      {log.adviceStatus === "ready" && (
        <ul className="mt-3 -ml-2 space-y-2.5 text-sm text-slate-700">
          {log.advice.map((item) => (
            <li
              key={item.id}
              className={`flex items-start gap-2 rounded-lg border p-2 transition ${
                item.completed
                  ? "border-teal-100 bg-teal-50/60"
                  : item.unable
                    ? "border-amber-200 bg-amber-50/50"
                    : "border-transparent bg-white/60"
              }`}
            >
              <label className="relative flex  shrink-0 cursor-pointer items-center justify-center">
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
                  className={`flex size-5 items-center justify-center rounded-md transition peer-focus-visible:outline-2 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-teal-700 ${
                    item.completed
                      ? "bg-teal-100 text-teal-800"
                      : "text-slate-400 hover:bg-teal-50 hover:text-teal-700"
                  }`}
                >
                  <CircleCheck aria-hidden="true" className="size-4" />
                </span>
              </label>
              <button
                type="button"
                aria-pressed={item.unable}
                aria-label={`No pude hacerlo: ${item.text}`}
                title="No pude hacerlo"
                onClick={() => onMarkUnable(log.id, item.id, !item.unable)}
                className={`flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-md transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-amber-700 ${
                  item.unable
                    ? "bg-amber-100 text-amber-800"
                    : "text-slate-400 hover:bg-amber-50 hover:text-amber-700"
                }`}
              >
                <CircleOff aria-hidden="true" className="size-4" />
              </button>
              <label
                htmlFor={`advice-${item.id}`}
                className={`min-w-0 cursor-pointer text-sm leading-snug ${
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
