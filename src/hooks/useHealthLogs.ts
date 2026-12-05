"use client";

import { useEffect, useRef, useState } from "react";
import {
  deleteHealthLog,
  insertHealthLog,
  listHealthLogs,
  migrateLocalHealthLogs,
  updateHealthLogAdvice,
} from "@/lib/supabase/healthLogs";
import type { AdviceItem, HealthLog, SymptomInput } from "@/types/health";

export function useHealthLogs(userId: string) {
  const [logs, setLogs] = useState<HealthLog[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [activeAdviceIds, setActiveAdviceIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const revision = useRef(0);
  const queues = useRef(new Map<string, Promise<void>>());

  useEffect(() => {
    let active = true;

    async function load() {
      const currentRevision = revision.current;
      try {
        await migrateLocalHealthLogs(userId);
        const loaded = await listHealthLogs(userId);
        if (active && currentRevision === revision.current) {
          setLogs(loaded);
          setStorageError(null);
          setIsHydrated(true);
        }
      } catch (error: unknown) {
        if (active) {
          setStorageError(
            error instanceof Error
              ? error.message
              : "No se pudo cargar el historial.",
          );
        }
      }
    }

    function refresh() {
      void load();
    }

    void load();
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      window.removeEventListener("focus", refresh);
    };
  }, [userId]);

  function setAdviceActive(logId: string, active: boolean): void {
    setActiveAdviceIds((current) => {
      const next = new Set(current);
      if (active) next.add(logId);
      else next.delete(logId);
      return next;
    });
  }

  async function addLog(input: SymptomInput): Promise<string> {
    if (!isHydrated) {
      throw new Error("Espera a que se cargue tu historial antes de guardar.");
    }
    const log: HealthLog = {
      ...input,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      advice: [],
      adviceStatus: "pending",
    };
    const saved = await insertHealthLog(userId, log);
    revision.current++;
    setLogs((current) => [saved, ...current]);
    setStorageError(null);
    return saved.id;
  }

  async function deleteLog(logId: string): Promise<boolean> {
    try {
      await deleteHealthLog(userId, logId);
      revision.current++;
      setLogs((current) => current.filter((log) => log.id !== logId));
      setStorageError(null);
      return true;
    } catch (error: unknown) {
      setStorageError(
        error instanceof Error
          ? error.message
          : "No se pudo eliminar el registro.",
      );
      return false;
    }
  }

  function updateLog(
    logId: string,
    update: (log: HealthLog) => Pick<HealthLog, "advice" | "adviceStatus">,
  ): Promise<boolean> {
    const previous = queues.current.get(logId) ?? Promise.resolve();
    const operation = previous.then(async () => {
      try {
        const saved = await updateHealthLogAdvice(userId, logId, update);
        revision.current++;
        setLogs((current) =>
          current.map((log) => (log.id === logId ? saved : log)),
        );
        setStorageError(null);
        return true;
      } catch (error: unknown) {
        setStorageError(
          error instanceof Error
            ? error.message
            : "No se pudo actualizar el registro.",
        );
        return false;
      }
    });
    const tail = operation.then(() => undefined);
    queues.current.set(logId, tail);
    void tail.then(() => {
      if (queues.current.get(logId) === tail) queues.current.delete(logId);
    });
    return operation;
  }

  async function setAdvicePending(logId: string): Promise<boolean> {
    setAdviceActive(logId, true);
    const saved = await updateLog(logId, (log) => ({
      advice: log.advice,
      adviceStatus: "pending",
    }));
    if (!saved) setAdviceActive(logId, false);
    return saved;
  }

  async function setAdvice(
    logId: string,
    adviceTexts: string[],
  ): Promise<void> {
    const advice: AdviceItem[] = adviceTexts.map((text) => ({
      id: crypto.randomUUID(),
      text,
      completed: false,
      unable: false,
    }));
    await updateLog(logId, () => ({ advice, adviceStatus: "ready" }));
    setAdviceActive(logId, false);
  }

  async function markAdviceFailed(logId: string): Promise<void> {
    await updateLog(logId, (log) => ({
      advice: log.advice,
      adviceStatus: "failed",
    }));
    setAdviceActive(logId, false);
  }

  function toggleAdvice(
    logId: string,
    adviceId: string,
    completed: boolean,
  ): void {
    void updateLog(logId, (log) => ({
      adviceStatus: log.adviceStatus,
      advice: log.advice.map((item) =>
        item.id === adviceId ? { ...item, completed, unable: false } : item,
      ),
    }));
  }

  function markAdviceUnable(
    logId: string,
    adviceId: string,
    unable: boolean,
  ): void {
    void updateLog(logId, (log) => ({
      adviceStatus: log.adviceStatus,
      advice: log.advice.map((item) =>
        item.id === adviceId ? { ...item, completed: false, unable } : item,
      ),
    }));
  }

  return {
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
  };
}
