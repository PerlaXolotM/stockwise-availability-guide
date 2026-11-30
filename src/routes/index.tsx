import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { AuthScreen } from "@/components/inventory/AuthScreen";
import { Survey } from "@/components/inventory/Survey";
import { Dashboard } from "@/components/inventory/Dashboard";
import { loadCompanies, loadInventory, saveCompany } from "@/lib/inventory-db";
import type { Company, Movement, Product } from "@/lib/inventory";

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

const ACTIVE_KEY = "stockwise-active-company";

function Index() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [companies, setCompanies] = useState<Company[] | undefined>(undefined);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setUser(s?.user ?? null));
    supabase.auth.getUser().then(({ data: d }) => setUser(d.user ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);

  const active = companies?.find((c) => c.id === activeId) ?? companies?.[0];
  const refresh = useCallback(async () => { if (active) setData(await loadInventory(active.id)); }, [active?.id]);

  const loadAll = useCallback(async (userId: string, preferId?: string) => {
    const list = await loadCompanies(userId);
    const saved = preferId ?? window.localStorage.getItem(ACTIVE_KEY);
    setCompanies(list);
    setActiveId(list.find((c) => c.id === saved)?.id ?? list[0]?.id ?? null);
  }, []);

  useEffect(() => {
    if (!user) { setCompanies(user === null ? [] : undefined); setData(null); return; }
    loadAll(user.id).catch(() => setError("No se pudo cargar tu inventario."));
  }, [user?.id, loadAll]);

  useEffect(() => {
    if (!active) return;
    window.localStorage.setItem(ACTIVE_KEY, active.id);
    setData(null);
    refresh().catch(() => setError("No se pudo cargar tu inventario."));
  }, [active?.id, refresh]);

  if (error) return <div className="grid min-h-screen place-items-center bg-background text-destructive">{error}</div>;
  if (user === undefined) return <Loading />;
  if (!user) return <AuthScreen />;
  if (companies === undefined) return <Loading />;
  if (!active || adding)
    return <Survey initial={null} onCancel={active ? () => setAdding(false) : undefined} onDone={async (p, demo) => {
      const id = await saveCompany(user.id, p, demo); await loadAll(user.id, id); setAdding(false);
    }} />;
  if (!data) return <Loading />;
  return <Dashboard key={active.id} profile={active} companies={companies} onSwitchCompany={setActiveId} onAddCompany={() => setAdding(true)} data={data} onChanged={refresh} onSignOut={() => supabase.auth.signOut()} />;
}
