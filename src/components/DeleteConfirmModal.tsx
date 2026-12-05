"use client";

import { useEffect, useRef, type KeyboardEvent, type RefObject } from "react";

interface DeleteConfirmModalProps {
  onCancel: () => void;
  onConfirm: () => void;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
}

export default function DeleteConfirmModal({
  onCancel,
  onConfirm,
  returnFocusRef,
}: DeleteConfirmModalProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previousFocus = returnFocusRef.current;
    cancelRef.current?.focus();

    return () => {
      if (previousFocus?.isConnected) {
        previousFocus.focus({ preventScroll: true });
      } else {
        document
          .querySelector<HTMLTextAreaElement>("textarea[name='symptoms']")
          ?.focus({
            preventScroll: true,
          });
      }
    };
  }, [returnFocusRef]);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key === "Escape") {
      event.preventDefault();
      onCancel();
    } else if (event.key === "Tab") {
      if (event.shiftKey && document.activeElement === cancelRef.current) {
        event.preventDefault();
        confirmRef.current?.focus();
      } else if (
        !event.shiftKey &&
        document.activeElement === confirmRef.current
      ) {
        event.preventDefault();
        cancelRef.current?.focus();
      }
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onCancel();
        }
      }}
      onKeyDown={handleKeyDown}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-title"
        aria-describedby="delete-description"
        className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl sm:p-6"
      >
        <h2 id="delete-title" className="text-lg font-semibold text-slate-800">
          ¿Eliminar registro?
        </h2>
        <p
          id="delete-description"
          className="mt-2 text-sm leading-6 text-slate-600"
        >
          También se eliminarán sus recomendaciones. Esta acción no se puede
          deshacer.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-700 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            ref={confirmRef}
            type="button"
            onClick={onConfirm}
            className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-700 cursor-pointer"
          >
            Eliminar
          </button>
        </div>
      </div>
    </div>
  );
}
