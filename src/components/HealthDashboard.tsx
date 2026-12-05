"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Info } from "lucide-react";
import AdviceChecklist from "@/components/AdviceChecklist";
import DeleteConfirmModal from "@/components/DeleteConfirmModal";
import HealthLogCard from "@/components/HealthLogCard";
import SessionControls from "@/components/SessionControls";
import SymptomForm from "@/components/SymptomForm";
import { useHealthLogs } from "@/hooks/useHealthLogs";
import { requestAdvice } from "@/lib/advice";
import type { AdviceRequest, HealthLog, SymptomInput } from "@/types/health";

interface HealthDashboardProps {
  userId: string;
}

export default function HealthDashboard({ userId }: HealthDashboardProps) {
  const {
    logs,
    isHydrated,
    storageError,
    activeAdviceIds,
    addLog,
    deleteLog,
    setAdvice,
    setAdvicePending,
    markAdviceFailed,
    toggleAdvice,
    markAdviceUnable,
  } = useHealthLogs(userId);
  const [selectedLogId, setSelectedLogId] = useState<string | null>(null);
  const [logToDelete, setLogToDelete] = useState<string | null>(null);
  const [draftId, setDraftId] = useState("initial-draft");
  const deleteButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!selectedLogId) {
      return;
    }

    document
      .getElementById(`record-${selectedLogId}`)
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [selectedLogId, logs.length]);

  async function generateAdvice(
    logId: string,
    input: AdviceRequest,
  ): Promise<void> {
    if (!(await setAdvicePending(logId))) {
      return;
    }
    let advice: string[];
    try {
      advice = await requestAdvice(input);
    } catch {
      await markAdviceFailed(logId);
      return;
    }
    await setAdvice(logId, advice);
  }

  async function handleSubmit(input: SymptomInput): Promise<void> {
    const logId = await addLog(input);
    setDraftId(crypto.randomUUID());
    setSelectedLogId(logId);
    await generateAdvice(logId, input);
  }

  async function handleRetry(log: HealthLog): Promise<void> {
    await generateAdvice(log.id, log);
  }

  async function handleDelete(): Promise<void> {
    if (logToDelete === null) {
      return;
    }

    const id = logToDelete;
    setLogToDelete(null);
    if (await deleteLog(id)) {
      setSelectedLogId((current) => (current === id ? null : current));
    }
  }

  return (
    <main className="min-h-screen bg-[linear-gradient(180deg,#c9edef_0%,#e0f4f3_100%)] text-slate-800">
      <div
        inert={logToDelete !== null}
        className="mx-auto max-w-6xl px-4 pb-12 sm:px-6 lg:px-8"
      >
        <header className="flex flex-col items-start gap-3 pt-4 sm:flex-row sm:items-center sm:gap-6">
          <Link
            className="shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-700"
            href="/"
            aria-label="Pausa, inicio"
          >
            <img src="/logo.png" alt="Pausa logo" className="w-24 sm:w-28" />
          </Link>
          <section className="border-l-2 border-cyan-300 pl-4">
            <h1 className="text-base font-semibold leading-6 tracking-tight text-slate-800 sm:text-lg sm:leading-7">
              Registra tus síntomas y encuentra ideas sencillas de autocuidado
              para acompañarte.
            </h1>
          </section>
          <SessionControls userId={userId} />
        </header>

        <div className="mt-5 flex items-start gap-3 rounded-xl border border-orange-200/80 bg-orange-50/70 px-4 py-3 text-sm leading-5 text-slate-700">
          <Info
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-orange-700"
          />
          <p>
            <strong className="font-semibold text-orange-700">
              Un recordatorio:
            </strong>{" "}
            las sugerencias son de bienestar general y no sustituyen la atención
            ni el diagnóstico médico. Para generar recomendaciones, el texto que
            escribas y el nivel de malestar se envían a Groq; evita incluir
            datos personales.
          </p>
        </div>

        {storageError && (
          <p
            role="alert"
            className="mt-4 rounded-lg border border-orange-200 bg-white px-4 py-3 text-sm text-orange-800"
          >
            {storageError}
          </p>
        )}

        {!isHydrated ? (
          <div
            aria-label="Cargando tu historial"
            className="mt-5 h-60 animate-pulse rounded-3xl bg-white"
          />
        ) : (
          <>
            <div
              key={draftId}
              className="mt-4 min-w-0 overflow-hidden rounded-2xl border border-cyan-100 bg-white shadow-[0_8px_24px_rgba(8,145,178,0.07)]"
            >
              <SymptomForm
                onSubmit={handleSubmit}
                title={
                  logs.length === 0 ? "Nuevo registro" : "Agregar otro registro"
                }
              />
              <AdviceChecklist
                log={null}
                onToggle={toggleAdvice}
                onMarkUnable={markAdviceUnable}
                onRetry={handleRetry}
              />
            </div>
            <section
              aria-label="Registros y recomendaciones"
              className="mt-4 grid grid-cols-1 items-start gap-4 md:grid-cols-2"
            >
              {logs.map((log) => (
                <HealthLogCard
                  key={log.id}
                  log={log}
                  selected={log.id === selectedLogId}
                  pendingIsActive={activeAdviceIds.has(log.id)}
                  onDelete={(logId, button) => {
                    deleteButtonRef.current = button;
                    setLogToDelete(logId);
                  }}
                  onToggle={toggleAdvice}
                  onMarkUnable={markAdviceUnable}
                  onRetry={handleRetry}
                />
              ))}
            </section>
          </>
        )}

        <footer className="mt-8 border-t border-cyan-100 pt-4 text-center text-xs leading-5 text-slate-500">
          Tus registros se guardan en Supabase. Si necesitas apoyo médico,
          comunícate con un profesional de salud.
        </footer>
      </div>
      {logToDelete !== null && (
        <DeleteConfirmModal
          onCancel={() => setLogToDelete(null)}
          onConfirm={handleDelete}
          returnFocusRef={deleteButtonRef}
        />
      )}
    </main>
  );
}
