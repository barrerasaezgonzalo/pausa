"use client";

import { useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

interface GoogleSignInProps {
  callbackFailed: boolean;
}

export default function GoogleSignIn({ callbackFailed }: GoogleSignInProps) {
  const [error, setError] = useState<string | null>(
    callbackFailed
      ? "No se pudo completar el inicio de sesión. Inténtalo de nuevo."
      : null,
  );
  const [isLoading, setIsLoading] = useState(false);

  async function signIn(): Promise<void> {
    setError(null);
    setIsLoading(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { error: signInError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      });
      if (signInError) {
        throw signInError;
      }
    } catch (signInError: unknown) {
      console.error(
        "No se pudo iniciar sesión con Google.",
        signInError instanceof Error ? signInError.name : "Error desconocido",
      );
      setError("No se pudo iniciar sesión con Google. Inténtalo de nuevo.");
      setIsLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && (
        <p
          role="alert"
          className="rounded-lg bg-orange-50 px-4 py-3 text-sm text-orange-800"
        >
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={signIn}
        disabled={isLoading}
        className="w-full cursor-pointer rounded-xl bg-cyan-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-cyan-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isLoading ? "Conectando..." : "Continuar con Google"}
      </button>
    </div>
  );
}
