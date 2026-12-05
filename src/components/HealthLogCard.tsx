"use client";

import { Trash } from "lucide-react";
import AdviceChecklist from "@/components/AdviceChecklist";
import type { HealthLog } from "@/types/health";

interface HealthLogCardProps {
  log: HealthLog;
  selected: boolean;
  pendingIsActive: boolean;
  onDelete: (logId: string, button: HTMLButtonElement) => void;
  onToggle: (logId: string, adviceId: string, completed: boolean) => void;
  onMarkUnable: (logId: string, adviceId: string, unable: boolean) => void;
  onRetry: (log: HealthLog) => Promise<void>;
}

export default function HealthLogCard({
  log,
  selected,
  pendingIsActive,
  onDelete,
  onToggle,
  onMarkUnable,
  onRetry,
}: HealthLogCardProps) {
  return (
    <div
      id={`record-${log.id}`}
      className={`min-w-0 overflow-hidden rounded-2xl border border-cyan-100 bg-white shadow-[0_8px_24px_rgba(8,145,178,0.07)] transition ${
        selected ? "ring-2 ring-cyan-300 ring-offset-2 ring-offset-cyan-50" : ""
      }`}
    >
      <article className="min-w-0 border-b border-cyan-100 px-4 py-3 sm:px-5">
        <div className="flex items-center justify-between gap-2">
          <p className="min-w-0 whitespace-pre-wrap break-words text-sm font-semibold leading-5 text-slate-800">
            {log.symptoms}
          </p>
          <button
            type="button"
            onClick={(event) => onDelete(log.id, event.currentTarget)}
            aria-label={`Eliminar registro: ${log.symptoms}`}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-orange-700 transition hover:bg-orange-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
          >
            <Trash aria-hidden="true" className="size-5" />
          </button>
        </div>

        <p className="mt-2 text-xs font-medium text-cyan-800">
          Nivel de malestar:{" "}
          {log.discomfort !== undefined
            ? `${log.discomfort}/5`
            : "no registrado"}
        </p>
        {log.note && (
          <p className="mt-3 whitespace-pre-wrap break-words rounded-lg bg-cyan-50 px-3 py-2 text-xs leading-5 text-slate-600">
            {log.note}
          </p>
        )}
      </article>
      <AdviceChecklist
        log={log}
        pendingIsActive={pendingIsActive}
        onToggle={onToggle}
        onMarkUnable={onMarkUnable}
        onRetry={onRetry}
      />
    </div>
  );
}
