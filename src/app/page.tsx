import { Suspense } from "react";
import { redirect } from "next/navigation";
import HealthDashboard from "@/components/HealthDashboard";
import { getVerifiedUserId } from "@/lib/supabase/server";

async function AuthenticatedHome() {
  const userId = await getVerifiedUserId();
  if (!userId) {
    redirect("/login");
  }

  return <HealthDashboard key={userId} userId={userId} />;
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-cyan-50 p-6 text-sm text-cyan-800">
          Cargando...
        </main>
      }
    >
      <AuthenticatedHome />
    </Suspense>
  );
}
