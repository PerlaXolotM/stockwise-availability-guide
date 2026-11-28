import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { AlertTriangle, Boxes, Globe, PackageCheck, PackagePlus, PackageMinus, RefreshCcw, LogOut, Plus, ShoppingCart, Store, TrendingUp, Factory } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { coverageDays, modulesFor, money, stageLabel, statusLabel, statusOf, suggestedPurchase, type Product, type Profile, type Stage, type Status } from "@/lib/inventory";
import { MovementDialog } from "./MovementDialog";
import { ProductDialog } from "./ProductDialog";
import { registerMovement } from "@/lib/inventory-db";

const statusClass: Record<Status, string> = {
  agotado: "bg-destructive text-destructive-foreground",
  bajo: "bg-warning text-warning-foreground",
  ok: "bg-success text-success-foreground",
  sobrestock: "bg-info text-info-foreground",
};
const chartConfig = { entradas: { label: "Entradas", color: "var(--chart-2)" }, salidas: { label: "Salidas", color: "var(--chart-1)" } } satisfies ChartConfig;

function Kpi({ icon: Icon, label, value, hint }: { icon: typeof Boxes; label: string; value: string; hint: string }) {
  return (
    <Card><CardContent className="flex items-start gap-4 p-5">
      <div className="rounded-lg bg-accent p-2.5 text-accent-foreground"><Icon className="size-5" /></div>
      <div className="min-w-0"><p className="text-sm text-muted-foreground">{label}</p><p className="font-display text-2xl font-bold">{value}</p><p className="truncate text-xs text-muted-foreground">{hint}</p></div>
    </CardContent></Card>
  );
}

export function Dashboard({ profile, data, onChanged, onEditSurvey, onSignOut }: {
  profile: Profile; data: { products: Product[]; movements: import("@/lib/inventory").Movement[] };
  onChanged: () => Promise<void>; onEditSurvey: () => void; onSignOut: () => void;
}) {
  const { products, movements } = data;
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Status | "todos">("todos");
  const mods = modulesFor(profile);
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const save = async (m: Parameters<typeof registerMovement>[0]): Promise<string | null> => {
    if (!byId.get(m.productId)) return "Elige un producto";
    try { await registerMovement(m); await onChanged(); return null; }
    catch (e) { return e instanceof Error ? e.message : "Error"; }
  };

  const counts = products.reduce((a, p) => { a[statusOf(p)]++; return a; }, { agotado: 0, bajo: 0, ok: 0, sobrestock: 0 } as Record<Status, number>);
  const value = products.reduce((s, p) => s + p.stock * p.cost, 0);
  const toBuy = products.map((p) => ({ p, qty: suggestedPurchase(p) })).filter((x) => x.qty > 0).sort((a, b) => coverageDays(a.p) - coverageDays(b.p));
  const buyCost = toBuy.reduce((s, x) => s + x.qty * x.p.cost, 0);

  const chart = useMemo(() => {
    const days: Record<string, { dia: string; entradas: number; salidas: number }> = {};
    for (let i = 13; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const k = d.toISOString().slice(0, 10);
      days[k] = { dia: d.toLocaleDateString("es-MX", { day: "2-digit", month: "short" }), entradas: 0, salidas: 0 };
    }
    for (const m of movements) { const row = days[m.date.slice(0, 10)]; if (row) row[m.type === "entrada" ? "entradas" : "salidas"] += m.qty; }
    return Object.values(days);
  }, [movements]);

  const list = products.filter((p) => (filter === "todos" || statusOf(p) === filter) && `${p.name} ${p.sku} ${p.category} ${p.branch}`.toLowerCase().includes(q.toLowerCase()));
  const branches = [...new Set(products.filter((p) => !p.stage).map((p) => p.branch))];

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <Boxes className="size-7 shrink-0 text-primary" />
            <div className="min-w-0"><p className="truncate font-display text-lg font-bold">{profile.company}</p><p className="text-xs text-muted-foreground">{profile.sector} · empresa {profile.size}</p></div>
          </div>
          <div className="flex flex-wrap gap-2">
            <MovementDialog products={products} onSave={save} defaultType="entrada" trigger={<Button><PackagePlus /> Entrada</Button>} />
            <MovementDialog products={products} onSave={save} defaultType="salida" trigger={<Button variant="outline"><PackageMinus /> Salida</Button>} />
            <ProductDialog defaultBranch={products[0]?.branch ?? "Almacén principal"} manufacturing={mods.manufacturing} onSaved={onChanged} trigger={<Button variant="outline"><Plus /> Producto</Button>} />
            <Button variant="ghost" onClick={onEditSurvey}><RefreshCcw /> Encuesta</Button>
            <Button variant="ghost" onClick={onSignOut} aria-label="Cerrar sesión"><LogOut /></Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-5 py-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Kpi icon={Boxes} label="Valor del inventario" value={money(value)} hint={`${products.length} productos registrados`} />
          <Kpi icon={AlertTriangle} label="Riesgo de desabasto" value={String(counts.agotado + counts.bajo)} hint={`${counts.agotado} agotados · ${counts.bajo} bajo mínimo`} />
          <Kpi icon={TrendingUp} label="Sobrestock" value={String(counts.sobrestock)} hint="Productos arriba del máximo" />
          <Kpi icon={ShoppingCart} label="Compra sugerida" value={money(buyCost)} hint={`${toBuy.length} productos por reponer`} />
        </div>

        <Tabs defaultValue="resumen">
          <TabsList className="h-auto flex-wrap">
            <TabsTrigger value="resumen">Resumen</TabsTrigger>
            <TabsTrigger value="productos">Existencias</TabsTrigger>
            <TabsTrigger value="compras">Plan de compras</TabsTrigger>
            <TabsTrigger value="movimientos">Movimientos</TabsTrigger>
            {mods.retail && <TabsTrigger value="sucursales">Sucursales y en línea</TabsTrigger>}
            {mods.manufacturing && <TabsTrigger value="manufactura">Manufactura</TabsTrigger>}
          </TabsList>

          <TabsContent value="resumen" className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
            <Card><CardHeader><CardTitle>Entradas vs. salidas</CardTitle><CardDescription>Unidades en los últimos 14 días</CardDescription></CardHeader>
              <CardContent><ChartContainer config={chartConfig} className="h-72 w-full">
                <BarChart data={chart}><CartesianGrid vertical={false} /><XAxis dataKey="dia" tickLine={false} axisLine={false} fontSize={11} /><YAxis tickLine={false} axisLine={false} width={30} />
                  <ChartTooltip content={<ChartTooltipContent />} /><Bar dataKey="entradas" fill="var(--color-entradas)" radius={4} /><Bar dataKey="salidas" fill="var(--color-salidas)" radius={4} /></BarChart>
              </ChartContainer></CardContent></Card>
            <Card><CardHeader><CardTitle>Salud del inventario</CardTitle><CardDescription>Distribución por estado</CardDescription></CardHeader>
              <CardContent className="space-y-4">{(Object.keys(counts) as Status[]).map((s) => (
                <div key={s} className="space-y-1.5"><div className="flex justify-between text-sm"><span>{statusLabel[s]}</span><span className="font-semibold">{counts[s]}</span></div>
                  <Progress value={(counts[s] / Math.max(1, products.length)) * 100} /></div>))}
                <div className="rounded-lg bg-muted p-3 text-sm"><p className="font-medium">Alertas urgentes</p>
                  <ul className="mt-2 space-y-1 text-muted-foreground">{toBuy.slice(0, 4).map(({ p }) => <li key={p.id}>• {p.name} ({p.branch}): {p.stock} uds, alcanza {coverageDays(p)} días</li>)}</ul></div>
              </CardContent></Card>
          </TabsContent>

          <TabsContent value="productos">
            <Card><CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between"><CardTitle>Existencias</CardTitle>
              <div className="flex flex-wrap gap-2"><Input className="w-56" placeholder="Buscar producto, SKU…" value={q} onChange={(e) => setQ(e.target.value)} />
                {(["todos", "agotado", "bajo", "ok", "sobrestock"] as const).map((s) => <Button key={s} size="sm" variant={filter === s ? "default" : "outline"} onClick={() => setFilter(s)}>{s === "todos" ? "Todos" : statusLabel[s]}</Button>)}</div></CardHeader>
              <CardContent className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead>Producto</TableHead><TableHead>Ubicación</TableHead><TableHead className="text-right">Stock</TableHead><TableHead className="text-right">Mín / Máx</TableHead><TableHead className="text-right">Cobertura</TableHead><TableHead>Estado</TableHead></TableRow></TableHeader>
                <TableBody>{list.map((p) => { const s = statusOf(p); const c = coverageDays(p); return (
                  <TableRow key={p.id}><TableCell><p className="font-medium">{p.name}</p><p className="text-xs text-muted-foreground">{p.sku} · {p.category}</p></TableCell><TableCell>{p.branch}</TableCell>
                    <TableCell className="text-right font-semibold">{p.stock}</TableCell><TableCell className="text-right text-muted-foreground">{p.min} / {p.max}</TableCell>
                    <TableCell className="text-right">{c === Infinity ? "—" : `${c} días`}</TableCell><TableCell><Badge className={statusClass[s]}>{statusLabel[s]}</Badge></TableCell></TableRow>); })}
                  {list.length === 0 && <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">Sin resultados</TableCell></TableRow>}</TableBody></Table></CardContent></Card>
          </TabsContent>

          <TabsContent value="compras">
            <Card><CardHeader><CardTitle>Plan de compras sugerido</CardTitle><CardDescription>Se compra cuando el stock llega al punto de reorden (mínimo + ventas diarias × días de entrega del proveedor), hasta completar el máximo.</CardDescription></CardHeader>
              <CardContent className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead>Producto</TableHead><TableHead className="text-right">Stock</TableHead><TableHead className="text-right">Alcanza</TableHead><TableHead className="text-right">Entrega</TableHead><TableHead className="text-right">Comprar</TableHead><TableHead className="text-right">Costo</TableHead></TableRow></TableHeader>
                <TableBody>{toBuy.map(({ p, qty }) => (<TableRow key={p.id}><TableCell><p className="font-medium">{p.name}</p><p className="text-xs text-muted-foreground">{p.branch}</p></TableCell><TableCell className="text-right">{p.stock}</TableCell>
                  <TableCell className={`text-right ${coverageDays(p) < p.leadTimeDays ? "font-semibold text-destructive" : ""}`}>{coverageDays(p)} días</TableCell><TableCell className="text-right">{p.leadTimeDays} días</TableCell>
                  <TableCell className="text-right font-semibold">{qty} uds</TableCell><TableCell className="text-right">{money(qty * p.cost)}</TableCell></TableRow>))}
                  {toBuy.length === 0 && <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">No hay compras pendientes</TableCell></TableRow>}</TableBody></Table></CardContent></Card>
          </TabsContent>

          <TabsContent value="movimientos">
            <Card><CardHeader><CardTitle>Historial de movimientos</CardTitle></CardHeader>
              <CardContent className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead>Fecha</TableHead><TableHead>Tipo</TableHead><TableHead>Producto</TableHead><TableHead className="text-right">Cantidad</TableHead><TableHead>Nota</TableHead></TableRow></TableHeader>
                <TableBody>{movements.slice(0, 60).map((m) => { const p = byId.get(m.productId); return (
                  <TableRow key={m.id}><TableCell className="whitespace-nowrap text-muted-foreground">{new Date(m.date).toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" })}</TableCell>
                    <TableCell><Badge variant={m.type === "entrada" ? "default" : "secondary"}>{m.type === "entrada" ? "Entrada" : "Salida"}</Badge></TableCell>
                    <TableCell>{p?.name} <span className="text-xs text-muted-foreground">· {p?.branch}</span></TableCell><TableCell className="text-right font-semibold">{m.type === "entrada" ? "+" : "−"}{m.qty}</TableCell><TableCell className="text-muted-foreground">{m.note}</TableCell></TableRow>); })}</TableBody></Table></CardContent></Card>
          </TabsContent>

          {mods.retail && <TabsContent value="sucursales" className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">{branches.map((b) => { const ps = products.filter((p) => p.branch === b); const risk = ps.filter((p) => ["agotado", "bajo"].includes(statusOf(p))).length; return (
              <Card key={b}><CardContent className="p-5"><div className="flex items-center gap-2"><Store className="size-4 text-primary" /><p className="font-semibold">{b}</p></div>
                <p className="mt-3 font-display text-2xl font-bold">{ps.reduce((s, p) => s + p.stock, 0)} <span className="text-sm font-normal text-muted-foreground">uds</span></p>
                <p className="text-sm text-muted-foreground">{ps.length} productos · {risk} en riesgo</p></CardContent></Card>); })}</div>
            {profile.online && <Card><CardHeader><CardTitle className="flex items-center gap-2"><Globe className="size-5" /> Disponibilidad en línea</CardTitle><CardDescription>Pedidos en línea recientes: {movements.filter((m) => m.note === "Pedido en línea").length}</CardDescription></CardHeader>
              <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{products.filter((p) => p.online).map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-2 rounded-lg border border-border p-3 text-sm"><span className="min-w-0 truncate">{p.name} · {p.branch}</span>
                  <Badge className={p.stock > 0 ? statusClass.ok : statusClass.agotado}>{p.stock > 0 ? "Disponible" : "Sin stock"}</Badge></div>))}</CardContent></Card>}
          </TabsContent>}

          {mods.manufacturing && <TabsContent value="manufactura">
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">{(Object.keys(stageLabel) as Stage[]).map((st) => (
              <Card key={st}><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Factory className="size-4 text-primary" /> {stageLabel[st]}</CardTitle></CardHeader>
                <CardContent className="space-y-3">{products.filter((p) => p.stage === st).map((p) => { const s = statusOf(p); return (
                  <div key={p.id} className="rounded-lg border border-border p-3"><div className="flex items-start justify-between gap-2"><p className="text-sm font-medium">{p.name}</p><Badge className={statusClass[s]}>{statusLabel[s]}</Badge></div>
                    <Progress className="mt-2" value={Math.min(100, (p.stock / p.max) * 100)} /><p className="mt-1 text-xs text-muted-foreground">{p.stock} de {p.max} uds máx.</p></div>); })}</CardContent></Card>))}</div>
          </TabsContent>}
        </Tabs>
        <p className="flex items-center gap-2 text-xs text-muted-foreground"><PackageCheck className="size-4" /> Tu inventario se guarda automáticamente en la nube.</p>
      </main>
    </div>
  );
}
