"use client";

import { useId, useState, type FormEvent } from "react";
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
    <section className="border-b border-cyan-100 p-4 sm:p-5">
      <div className="mb-4">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-cyan-800">
          {title}
        </p>
      </div>

      <form className="space-y-3" onSubmit={handleSubmit}>
        <div>
          <label
            htmlFor={`${formId}-symptoms`}
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Síntomas
          </label>
          <textarea
            id={`${formId}-symptoms`}
            name="symptoms"
            required
            minLength={3}
            maxLength={1000}
            rows={5}
            value={symptoms}
            onChange={(event) => setSymptoms(event.target.value)}
            placeholder="Cuéntame cómo te sientes..."
            className="w-full resize-y rounded-xl border border-cyan-100 bg-cyan-50/40 px-3.5 py-2.5 text-sm leading-5 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-4 focus:ring-cyan-100/70"
          />
        </div>

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-slate-700">
            Nivel de malestar
          </legend>
          <div className="grid max-w-md grid-cols-5 gap-2">
            {discomfortLevels.map((level) => (
              <label
                key={level}
                className={`cursor-pointer rounded-lg border px-2 py-2 text-center text-sm font-semibold transition ${
                  discomfort === level
                    ? "border-cyan-700 bg-cyan-700 text-white shadow-sm"
                    : "border-cyan-100 bg-white text-slate-600 hover:border-cyan-300 hover:bg-cyan-50"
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
                <span className="block rounded peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-cyan-700">
                  {level}
                </span>
              </label>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            1 es muy leve y 5 es muy intenso.
          </p>
        </fieldset>

        <div>
          <label
            htmlFor={`${formId}-note`}
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Nota <span className="font-normal text-slate-400">(opcional)</span>
          </label>
          <input
            id={`${formId}-note`}
            name="note"
            type="text"
            maxLength={1000}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Algo que quieras recordar..."
            className="w-full rounded-xl border border-cyan-100 bg-cyan-50/40 px-3.5 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-4 focus:ring-cyan-100/70"
          />
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-orange-200 bg-orange-50 px-3.5 py-2.5 text-sm leading-5 text-orange-800"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={
            isSubmitting || symptoms.trim().length < 3 || discomfort === null
          }
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-cyan-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-cyan-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-700 disabled:cursor-not-allowed disabled:opacity-55"
        >
          {isSubmitting ? "Preparando ideas..." : "Obtener consejos"}
        </button>
      </form>
    </section>
  );
}
