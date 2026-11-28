import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { AuthScreen } from "@/components/inventory/AuthScreen";
import { Survey } from "@/components/inventory/Survey";
import { Dashboard } from "@/components/inventory/Dashboard";
import { loadCompany, loadInventory, saveCompany } from "@/lib/inventory-db";
import type { Movement, Product, Profile } from "@/lib/inventory";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Stockwise · Panel de control de inventario" },
      { name: "description", content: "Monitorea existencias, entradas y salidas, sucursales y manufactura, y planea compras sin desabasto ni sobrestock." },
      { property: "og:title", content: "Stockwise · Panel de control de inventario" },
      { property: "og:description", content: "Monitorea tu inventario y planea compras sin desabasto ni sobrestock." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

type Data = { products: Product[]; movements: Movement[] };

function Loading() {
  return <div className="grid min-h-screen place-items-center bg-background text-muted-foreground">Cargando…</div>;
}

function Index() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setUser(s?.user ?? null));
    supabase.auth.getUser().then(({ data: d }) => setUser(d.user ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);

  const refresh = useCallback(async () => setData(await loadInventory()), []);

  useEffect(() => {
    if (!user) { setProfile(user === null ? null : undefined); setData(null); return; }
    loadCompany(user.id).then(async (p) => { setProfile(p); if (p) await refresh(); }).catch(() => setError("No se pudo cargar tu inventario."));
  }, [user?.id, refresh]);

  if (error) return <div className="grid min-h-screen place-items-center bg-background text-destructive">{error}</div>;
  if (user === undefined) return <Loading />;
  if (!user) return <AuthScreen />;
  if (profile === undefined) return <Loading />;
  if (!profile || editing)
    return <Survey initial={profile} onDone={async (p, demo) => {
      await saveCompany(user.id, p, demo); setProfile(p); setEditing(false); await refresh();
    }} />;
  if (!data) return <Loading />;
  return <Dashboard profile={profile} data={data} onChanged={refresh} onEditSurvey={() => setEditing(true)} onSignOut={() => supabase.auth.signOut()} />;
}
