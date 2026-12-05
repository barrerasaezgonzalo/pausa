import { Suspense } from "react";
import GoogleSignIn from "@/components/GoogleSignIn";

interface LoginPageProps {
  searchParams: Promise<{ error?: string | string[] }>;
}

async function LoginForm({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  return <GoogleSignIn callbackFailed={params.error === "auth"} />;
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[linear-gradient(180deg,#c9edef_0%,#e0f4f3_100%)] px-4 py-12 text-slate-800">
      <section className="w-full max-w-sm rounded-2xl border border-cyan-100 bg-white p-6 shadow-[0_8px_24px_rgba(8,145,178,0.07)]">
        <img src="/logo.png" alt="Pausa logo" className="mx-auto w-28" />
        <h1 className="mt-4 text-center text-lg font-semibold">
          Tu espacio personal
        </h1>
        <p className="mb-5 mt-2 text-center text-sm leading-5 text-slate-600">
          Inicia sesión para continuar con tus registros.
        </p>
        <Suspense
          fallback={
            <p className="text-center text-sm text-slate-500">Cargando...</p>
          }
        >
          <LoginForm searchParams={searchParams} />
        </Suspense>
      </section>
    </main>
  );
}
