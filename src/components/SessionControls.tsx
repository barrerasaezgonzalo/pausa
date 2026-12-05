"use client";

import { useEffect, useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

interface SessionControlsProps {
  userId: string;
}

export default function SessionControls({ userId }: SessionControlsProps) {
  const [error, setError] = useState<string | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);

  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || (event === "INITIAL_SESSION" && !session)) {
        window.location.replace("/login");
      } else if (
        (event === "SIGNED_IN" || event === "INITIAL_SESSION") &&
        session &&
        session.user.id !== userId
      ) {
        window.location.reload();
      }
    });

    return () => data.subscription.unsubscribe();
  }, [userId]);

  async function signOut(): Promise<void> {
    setError(null);
    setIsSigningOut(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { error: signOutError } = await supabase.auth.signOut({
        scope: "local",
      });
      if (signOutError) {
        throw signOutError;
      }
      window.location.replace("/login");
    } catch (signOutError: unknown) {
      console.error(
        "No se pudo cerrar la sesión.",
        signOutError instanceof Error ? signOutError.name : "Error desconocido",
      );
      setError("No se pudo cerrar la sesión. Inténtalo de nuevo.");
      setIsSigningOut(false);
    }
  }

  return (
    <div className="shrink-0 ml-auto">
      <button
        type="button"
        onClick={signOut}
        disabled={isSigningOut}
        className="cursor-pointer rounded-lg border border-slate-200/80 bg-white/80 px-4 py-2 text-sm font-medium text-slate-600 shadow-sm transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSigningOut ? "Cerrando..." : "Cerrar sesión"}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-xs text-orange-800">
          {error}
        </p>
      )}
    </div>
  );
}
