import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseConfig } from "@/lib/supabase/config";

export async function createServerSupabaseClient() {
  const cookieStore = await cookies();
  const { url, key } = getSupabaseConfig();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll() {
        throw new Error(
          "La sesión debe actualizarse mediante el proxy de autenticación.",
        );
      },
    },
  });
}

export async function getVerifiedUserId(): Promise<string | null> {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error) {
    if (
      error.name === "AuthSessionMissingError" ||
      error.name === "AuthInvalidJwtError" ||
      error.status === 400 ||
      error.status === 401 ||
      error.status === 403
    ) {
      return null;
    }

    console.error("No se pudo verificar la sesión.", error.name);
    throw new Error("No se pudo verificar la sesión. Inténtalo más tarde.");
  }

  return typeof data?.claims?.sub === "string" ? data.claims.sub : null;
}
