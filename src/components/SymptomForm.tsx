"use client";

import { useId, useState, type FormEvent } from "react";
import { discomfortPresentation } from "@/lib/discomfortPresentation";
import type { DiscomfortLevel, SymptomInput } from "@/types/health";

interface SymptomFormProps {
  onSubmit: (input: SymptomInput) => Promise<void>;
  title?: string;
}

const discomfortLevels: DiscomfortLevel[] = [1, 2, 3, 4, 5];

export default function SymptomForm({
  onSubmit,
  title = "Nuevo registro",
}: SymptomFormProps) {
  const formId = useId();
  const [symptoms, setSymptoms] = useState("");
  const [discomfort, setDiscomfort] = useState<DiscomfortLevel | null>(null);
  const [note, setNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (discomfort === null) {
      setError("Selecciona tu nivel de malestar.");
      return;
    }
    setIsSubmitting(true);
    setError(null);

    try {
      const trimmedNote = note.trim();
      await onSubmit({
        symptoms: symptoms.trim(),
        discomfort,
        ...(trimmedNote ? { note: trimmedNote } : {}),
      });
      setSymptoms("");
      setNote("");
      setDiscomfort(null);
    } catch (submitError: unknown) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "No se pudo completar la solicitud. Inténtalo de nuevo.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div>
      <div className="mb-5 flex items-center justify-between">
        <h2 className="text-xs font-bold uppercase tracking-wider text-teal-700">
          {title}
        </h2>
        <span className="text-xs text-slate-400">Hoy</span>
      </div>

      <form className="space-y-6" onSubmit={handleSubmit}>
        <div>
          <label
            htmlFor={`${formId}-symptoms`}
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            ¿Cómo te sientes hoy?
          </label>
          <textarea
            id={`${formId}-symptoms`}
            name="symptoms"
            required
            minLength={3}
            maxLength={1000}
            rows={3}
            value={symptoms}
            onChange={(event) => setSymptoms(event.target.value)}
            placeholder="Ej. Tengo un poco de tensión en los hombros y me cuesta concentrarme..."
            className="w-full resize-y rounded-lg border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm leading-5 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10"
          />
        </div>

        <fieldset>
          <legend className="mb-2 flex w-full items-center justify-between gap-3 text-sm font-semibold text-slate-700">
            <span>Nivel de malestar</span>
            <span
              aria-live="polite"
              className={`rounded-lg border px-2.5 py-0.5 text-xs font-medium ${
                discomfort === null
                  ? "border-slate-200 py-2 text-slate-500"
                  : discomfortPresentation[discomfort].badgeClass
              }`}
            >
              {discomfort === null
                ? "Sin seleccionar"
                : `${discomfort} · ${discomfortPresentation[discomfort].label}`}
            </span>
          </legend>
          <div className="grid max-w-md grid-cols-5 gap-2.5">
            {discomfortLevels.map((level) => (
              <label
                key={level}
                className={`cursor-pointer rounded-xl border px-2 py-2.5 text-center text-sm font-semibold transition ${
                  discomfort === level
                    ? `${discomfortPresentation[level].buttonClass} text-white shadow-sm`
                    : `${discomfortPresentation[level].bgClass} border-slate-200 text-slate-600 hover:border-teal-400`
                }`}
              >
                <input
                  type="radio"
                  name={`${formId}-discomfort`}
                  value={level}
                  checked={discomfort === level}
                  onChange={() => setDiscomfort(level)}
                  required
                  className="sr-only peer"
                />
                <span className="block rounded peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-teal-700">
                  {level}
                </span>
              </label>
            ))}
          </div>
          <div className="mt-1.5 grid max-w-md grid-cols-5 gap-2.5 text-center text-[11px] text-slate-400">
            <span className="col-start-1">Muy leve</span>
            <span className="col-start-3">Moderado</span>
            <span className="col-start-5">Muy intenso</span>
          </div>
        </fieldset>

        <div>
          <label
            htmlFor={`${formId}-note`}
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Nota o contexto{" "}
            <span className="font-normal text-slate-400">(opcional)</span>
          </label>
          <input
            id={`${formId}-note`}
            name="note"
            type="text"
            maxLength={1000}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Ej. Dormí 5 horas, tomé poco agua..."
            className="w-full rounded-2xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10"
          />
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-5 text-amber-800"
          >
            {error}
          </p>
        )}

        <div className="flex flex-col gap-4 pt-1 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-400">
            Tus sugerencias se generarán al instante.
          </p>
          <button
            type="submit"
            disabled={
              isSubmitting || symptoms.trim().length < 3 || discomfort === null
            }
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-600 px-7 py-3 text-sm font-semibold text-white shadow-sm shadow-teal-600/20 transition hover:bg-teal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-55 sm:w-auto"
          >
            {isSubmitting ? "Preparando ideas..." : "Obtener consejos"}
          </button>
        </div>
      </form>
    </div>
  );
}
