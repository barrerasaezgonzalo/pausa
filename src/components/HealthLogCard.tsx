"use client";

import { useSyncExternalStore } from "react";
import { Trash } from "lucide-react";
import AdviceChecklist from "@/components/AdviceChecklist";
import { discomfortPresentation } from "@/lib/discomfortPresentation";
import type { HealthLog } from "@/types/health";

const subscribeToTimeZoneChanges = () => () => {};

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
  const createdAtLabel = useSyncExternalStore(
    subscribeToTimeZoneChanges,
    () =>
      new Intl.DateTimeFormat("es-ES", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(log.createdAt)),
    () => new Date(log.createdAt).toISOString().slice(0, 10),
  );

  return (
    <article
      id={`record-${log.id}`}
      className={`min-w-0 rounded-lg border border-slate-200/70 bg-white/95 p-6 shadow-sm transition ${
        selected ? "ring-2 ring-teal-300 ring-offset-2 ring-offset-teal-50" : ""
      }`}
    >
      <header className="mb-3 flex items-start justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
              log.discomfort !== undefined
                ? discomfortPresentation[log.discomfort].badgeClass
                : "border-slate-200 bg-slate-50 text-slate-600"
            }`}
          >
            Malestar:{" "}
            {log.discomfort !== undefined
              ? `${log.discomfort}/5 · ${discomfortPresentation[log.discomfort].label}`
              : "no registrado"}
          </span>
          <time className="text-xs text-slate-400" dateTime={log.createdAt}>
            {createdAtLabel}
          </time>
        </div>
        <button
          type="button"
          onClick={(event) => onDelete(log.id, event.currentTarget)}
          aria-label={`Eliminar registro: ${log.symptoms}`}
          title="Eliminar registro"
          className="shrink-0 cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
        >
          <Trash aria-hidden="true" className="size-5" />
        </button>
      </header>
      <p className="mb-3 whitespace-pre-wrap break-words text-sm font-medium leading-relaxed text-slate-800 sm:text-base">
        {log.symptoms}
      </p>
      {log.note && (
        <p className="mb-5 inline-flex max-w-full items-center gap-2 break-words rounded-lg  border border-slate-100 bg-slate-50 px-3 py-1.5 text-xs text-slate-600">
          <span className="shrink-0 font-semibold text-slate-500">Nota:</span>
          {log.note}
        </p>
      )}
      <AdviceChecklist
        log={log}
        pendingIsActive={pendingIsActive}
        onToggle={onToggle}
        onMarkUnable={onMarkUnable}
        onRetry={onRetry}
      />
    </article>
  );
}
