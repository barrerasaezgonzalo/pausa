"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Info, Pause } from "lucide-react";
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
    <main className="min-h-screen bg-[linear-gradient(180deg,#e6f4f5_0%,#f4f9f9_100%)] text-slate-800">
      <div
        inert={logToDelete !== null}
        className="mx-auto max-w-3xl px-4 py-8 sm:px-6"
      >
        <header className="flex items-center justify-between gap-4">
          <Link
            className="flex shrink-0 items-center gap-3.5 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            href="/"
            aria-label="Pausa, inicio"
          >
            <span className="flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-cyan-600 text-white shadow-sm">
              <Pause aria-hidden="true" className="size-9 fill-current" />
            </span>
            <span>
              <span className="block text-xl font-bold leading-none tracking-tight text-slate-900">
                Pausa
              </span>
              <span className="text-xs font-medium text-teal-700">
                Un espacio para ti
              </span>
            </span>
          </Link>
          <SessionControls userId={userId} />
        </header>

        <p className="mb-5 pl-2 mt-6 text-sm text-slate-600 sm:text-base">
          Registra tus síntomas y encuentra ideas sencillas de autocuidado para
          acompañarte.
        </p>

        <div className="mb-4 flex items-start gap-3 rounded-lg border border-amber-200/80 bg-amber-50/90 px-4 py-3 text-xs leading-5 text-amber-900 sm:text-sm">
          <Info
            aria-hidden="true"
            className="mt-0.5 size-5 shrink-0 text-amber-600"
          />
          <p>
            <strong className="font-semibold">Recordatorio:</strong> estas
            sugerencias son de bienestar general y no sustituyen la atención
            médica. El texto y el nivel de malestar que registres se envían a AI
            para generar recomendaciones; evita incluir datos personales
            sensibles.
          </p>
        </div>

        {storageError && (
          <p
            role="alert"
            className="mb-4 rounded-xl border border-amber-200 bg-white px-4 py-3 text-sm text-amber-800"
          >
            {storageError}
          </p>
        )}

        {!isHydrated ? (
          <div
            aria-label="Cargando tu historial"
            className="h-60 animate-pulse rounded-3xl bg-white"
          />
        ) : (
          <>
            <section
              key={draftId}
              className="min-w-0 rounded-lg border border-slate-100 bg-white p-6 shadow-sm sm:p-8"
            >
              <SymptomForm
                onSubmit={handleSubmit}
                title={
                  logs.length === 0 ? "Nuevo registro" : "Agregar otro registro"
                }
              />
            </section>
            <section aria-label="Registros y recomendaciones" className="mt-10">
              <div className="mb-4 flex items-center justify-between px-1">
                <h2 className="text-base font-bold text-slate-800">
                  Tus registros anteriores
                </h2>
                <span className="rounded-lg border border-slate-200/70 bg-white/80 px-3 py-1 text-xs font-medium text-slate-500">
                  {logs.length} {logs.length === 1 ? "registro" : "registros"}
                </span>
              </div>
              {logs.length > 0 ? (
                <div className="space-y-5">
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
                </div>
              ) : (
                <p className="rounded-lg border border-dashed border-slate-300 bg-white/60 px-6 py-8 text-center text-sm text-slate-500">
                  Tus registros aparecerán aquí cuando guardes el primero.
                </p>
              )}
            </section>
          </>
        )}

        <footer className="mt-12 space-y-1 border-t border-slate-200/70 pt-6 text-center text-xs leading-5 text-slate-400">
          <p>
            Tus registros se almacenan de forma privada en Supabase. Las
            sugerencias se procesan mediante Groq AI.
          </p>
          <p>
            Si experimentas síntomas persistentes o graves, consulta a un
            profesional de la salud.
          </p>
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
