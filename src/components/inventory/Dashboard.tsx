import { useMemo, useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  Boxes,
  CircleDollarSign,
  FileText,
  Home,
  LogOut,
  Package,
  PackageMinus,
  PackagePlus,
  Pencil,
  Trash2,
  Plus,
  Search,
  ShoppingCart,
  Truck,
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ExcelImport } from "./ExcelImport";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  useSidebar,
} from "@/components/ui/sidebar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { coverageDays, dailyOutflow, estimatedInvestment, wholeOutflow, money, movementKind, type Movement, type MovementKind, type Company, type Product } from "@/lib/inventory";
import { deleteProduct, registerMovement } from "@/lib/inventory-db";
import { MovementDialog } from "./MovementDialog";
import { ProductDialog } from "./ProductDialog";

type Section = "inicio" | "inventario" | "movimientos" | "ventas" | "compras" | "reportes";
type VisualStatus = "agotado" | "bajo" | "ok";

const navigation = [
  { id: "inicio" as const, label: "Inicio", icon: Home },
  { id: "inventario" as const, label: "Inventario", icon: Package },
  { id: "movimientos" as const, label: "Movimientos", icon: ArrowLeftRight },
  { id: "ventas" as const, label: "Ventas", icon: ShoppingCart },
  { id: "reportes" as const, label: "Reportes", icon: FileText },
  { id: "compras" as const, label: "Plan de compras", icon: Truck },
];

const sectionCopy: Record<Section, { title: string; description: string }> = {
  inicio: { title: "Resumen de inventario", description: "Una vista rápida de lo que entra, sale y necesita tu atención." },
  inventario: { title: "Productos", description: "Consulta existencias y mantén actualizado tu catálogo." },
  movimientos: { title: "Movimientos", description: "Registra entradas, salidas y ventas en un solo historial." },
  ventas: { title: "Ventas", description: "Revisa los productos vendidos y el importe registrado." },
  compras: { title: "Plan de compras", description: "Qué comprar y cuándo, según tu stock," },
  reportes: { title: "Reportes", description: "Detecta tendencias y el estado general de tus existencias." },
};

const statusLabel: Record<VisualStatus, string> = { agotado: "Agotado", bajo: "Stock bajo", ok: "Disponible" };
const statusClass: Record<VisualStatus, string> = {
  agotado: "bg-destructive/10 text-destructive hover:bg-destructive/10",
  bajo: "bg-warning/20 text-warning-foreground hover:bg-warning/20",
  ok: "bg-success/10 text-success hover:bg-success/10",
};
const movementLabel: Record<MovementKind, string> = { entrada: "Entrada", salida: "Salida", venta: "Venta" };
const movementClass: Record<MovementKind, string> = {
  entrada: "bg-success/10 text-success hover:bg-success/10",
  salida: "bg-warning/20 text-warning-foreground hover:bg-warning/20",
  venta: "bg-accent text-primary hover:bg-accent",
};
const chartConfig = {
  entradas: { label: "Entradas", color: "var(--chart-2)" },
  salidas: { label: "Salidas", color: "var(--chart-1)" },
} satisfies ChartConfig;

const visualStatus = (p: Product): VisualStatus => (p.stock <= 0 ? "agotado" : p.stock <= p.min ? "bajo" : "ok");
const formatDate = (date: string) => new Date(date).toLocaleString("es-MX", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

function InventorySidebar({ section, onChange, profile, companies, onSwitchCompany, onAddCompany, onSignOut }: {
  companies: Company[];
  onSwitchCompany: (id: string) => void;
  onAddCompany: () => void;
  section: Section;
  onChange: (section: Section) => void;
  profile: Company;
  onSignOut: () => void;
}) {
  const { setOpenMobile, toggleSidebar } = useSidebar();
  const choose = (next: Section) => { onChange(next); setOpenMobile(false); };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="p-4 group-data-[collapsible=icon]:p-2">
        <div className="flex items-center gap-3 group-data-[collapsible=icon]:justify-center">
          <button type="button" onClick={toggleSidebar} aria-label="Abrir o cerrar el menú" title="Abrir o cerrar el menú" className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl bg-primary text-primary-foreground transition-colors hover:opacity-90 group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:rounded-lg"><Boxes className="size-5 group-data-[collapsible=icon]:size-4" /></button>
          <div className="min-w-0 group-data-[collapsible=icon]:hidden">
            <p className="font-display text-lg font-bold">Inventario ♥</p>
            <div className="flex items-center gap-1">
              {companies.length > 1
                ? <select aria-label="Cambiar empresa" value={profile.id} onChange={(event) => onSwitchCompany(event.target.value)} className="min-w-0 flex-1 truncate rounded-md bg-transparent text-xs text-muted-foreground">
                    {companies.map((c) => <option key={c.id} value={c.id}>{c.company}</option>)}
                  </select>
                : <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{profile.company}</p>}
              <Button variant="ghost" size="icon" className="size-6 shrink-0" aria-label="Registrar otra empresa" title="Registrar otra empresa" onClick={onAddCompany}><Plus className="size-3.5" /></Button>
            </div>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {navigation.map(({ id, label, icon: Icon }) => (
                <SidebarMenuItem key={id}>
                  <SidebarMenuButton
                    isActive={section === id}
                    tooltip={label}
                    onClick={() => choose(id)}
                    className="h-12 rounded-xl px-3 data-[active=true]:bg-primary data-[active=true]:text-primary-foreground data-[active=true]:shadow-soft"
                  >
                    <Icon /><span>{label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="p-3 group-data-[collapsible=icon]:p-2">
        <div className="mb-2 rounded-xl bg-accent p-3 group-data-[collapsible=icon]:hidden">
          <p className="text-xs font-medium text-accent-foreground">Inventario al día</p>
          <p className="mt-1 text-xs text-muted-foreground">Tus cambios se guardan automáticamente.</p>
        </div>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="Cerrar sesión" onClick={onSignOut} className="rounded-xl">
              <LogOut /><span>Cerrar sesión</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}

function Kpi({ icon: Icon, label, value, hint, tone = "primary", dialog }: {
  icon: typeof Boxes;
  label: string;
  value: string;
  hint: string;
  tone?: "primary" | "success" | "info" | "warning";
  dialog?: { title: string; description: string; body: ReactNode };
}) {
  const tones = {
    primary: "bg-accent text-primary",
    success: "bg-success/10 text-success",
    info: "bg-info/10 text-info",
    warning: "bg-warning/20 text-warning-foreground",
  };
  const card = (
    <Card>
      <CardContent className="flex items-center gap-4 p-5">
        <div className={`grid size-11 shrink-0 place-items-center rounded-xl ${tones[tone]}`}><Icon className="size-5" /></div>
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="font-display text-2xl font-bold tracking-tight">{value}</p>
          <p className="truncate text-xs text-muted-foreground">{hint}</p>
        </div>
      </CardContent>
    </Card>
  );
  if (!dialog) return card;
  return (
    <Dialog>
      <DialogTrigger asChild><button type="button" className="w-full rounded-2xl text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">{card}</button></DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>{dialog.title}</DialogTitle><DialogDescription>{dialog.description}</DialogDescription></DialogHeader>
        {dialog.body}
      </DialogContent>
    </Dialog>
  );
}

type KpiRow = { id: string; name: string; sub: string; qty: string; extra?: string };

function KpiList({ rows, empty }: { rows: KpiRow[]; empty: string }) {
  return (
    <ul className="max-h-80 divide-y overflow-auto">
      {rows.map((row) => <li key={row.id} className="flex items-center justify-between gap-3 py-2 text-sm">
        <span className="min-w-0"><span className="block truncate font-medium">{row.name}</span><span className="text-xs text-muted-foreground">{row.sub}</span></span>
        <span className="shrink-0 text-right font-semibold">{row.qty}{row.extra && <span className="block text-xs font-normal text-muted-foreground">{row.extra}</span>}</span>
      </li>)}
      {rows.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">{empty}</li>}
    </ul>
  );
}

function MovementChart({ movements, days = 7 }: { movements: Movement[]; days?: number }) {
  const data = useMemo(() => {
    const rows: Record<string, { dia: string; entradas: number; salidas: number }> = {};
    for (let i = days - 1; i >= 0; i--) {
      const date = new Date(Date.now() - i * 86400000);
      rows[date.toISOString().slice(0, 10)] = {
        dia: date.toLocaleDateString("es-MX", { day: "2-digit", month: "short" }), entradas: 0, salidas: 0,
      };
    }
    for (const movement of movements) {
      const row = rows[movement.date.slice(0, 10)];
      if (row) row[movement.type === "entrada" ? "entradas" : "salidas"] += movement.qty;
    }
    return Object.values(rows);
  }, [movements, days]);

  return (
    <ChartContainer config={chartConfig} className="h-64 w-full">
      <BarChart data={data} margin={{ left: -18, right: 4, top: 8 }}>
        <CartesianGrid vertical={false} strokeDasharray="4 4" />
        <XAxis dataKey="dia" tickLine={false} axisLine={false} fontSize={11} />
        <YAxis tickLine={false} axisLine={false} width={38} allowDecimals={false} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Bar dataKey="entradas" fill="var(--color-entradas)" radius={[5, 5, 0, 0]} />
        <Bar dataKey="salidas" fill="var(--color-salidas)" radius={[5, 5, 0, 0]} />
      </BarChart>
    </ChartContainer>
  );
}

function RecentMovements({ movements, byId, onViewAll }: { movements: Movement[]; byId: Map<string, Product>; onViewAll: () => void }) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <div><CardTitle>Movimientos recientes</CardTitle><CardDescription className="mt-1">Entradas, salidas y ventas</CardDescription></div>
        <Button variant="ghost" size="sm" onClick={onViewAll}>Ver todos</Button>
      </CardHeader>
      <CardContent className="space-y-2">
        {movements.slice(0, 6).map((movement) => {
          const kind = movementKind(movement);
          const product = byId.get(movement.productId);
          return (
            <div key={movement.id} className="flex items-center gap-3 rounded-xl bg-muted/70 p-3">
              <div className={`grid size-9 shrink-0 place-items-center rounded-lg ${movementClass[kind]}`}>
                {kind === "entrada" ? <PackagePlus className="size-4" /> : kind === "venta" ? <ShoppingCart className="size-4" /> : <PackageMinus className="size-4" />}
              </div>
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{product?.name ?? "Producto"}</p><p className="text-xs text-muted-foreground">{formatDate(movement.date)}</p></div>
              <div className="text-right"><p className="text-sm font-semibold">{movement.type === "entrada" ? "+" : "−"}{movement.qty}</p><p className="text-xs text-muted-foreground">{movementLabel[kind]}</p></div>
            </div>
          );
        })}
        {movements.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">Aún no hay movimientos registrados.</p>}
      </CardContent>
    </Card>
  );
}

function ProductsTable({ products, lastMovement, defaultBranch, companyId, onSaved }: {
  companyId: string;
  products: Product[];
  lastMovement: Map<string, string>;
  defaultBranch: string;
  onSaved: () => Promise<void>;
}) {
  return (
    <Card>
      <CardContent className="overflow-x-auto p-0">
        <Table>
          <TableHeader><TableRow><TableHead>Código</TableHead><TableHead>Nombre</TableHead><TableHead>Categoría</TableHead><TableHead className="text-right">Stock</TableHead><TableHead className="text-right">Precio de venta</TableHead><TableHead>Estado</TableHead><TableHead>Última actualización</TableHead><TableHead className="w-24"><span className="sr-only">Acciones</span></TableHead></TableRow></TableHeader>
          <TableBody>
            {products.map((product) => {
              const status = visualStatus(product);
              const updated = lastMovement.get(product.id);
              return (
                <TableRow key={product.id}>
                  <TableCell className="font-mono text-xs text-muted-foreground">{product.sku}</TableCell>
                  <TableCell className="min-w-48 font-medium">{product.name}</TableCell>
                  <TableCell>{product.category}</TableCell>
                  <TableCell className="text-right font-semibold">{product.stock} <span className="text-xs font-normal text-muted-foreground">{product.unit ?? "piezas"}</span></TableCell>
                  <TableCell className="whitespace-nowrap text-right font-semibold">{money(product.price)}</TableCell>
                  <TableCell><Badge className={statusClass[status]}><span className="mr-1 size-1.5 rounded-full bg-current" />{statusLabel[status]}</Badge></TableCell>
                  <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{updated ? formatDate(updated) : "Sin movimientos"}</TableCell>
                  <TableCell>
                    <div className="flex">
                      <ProductDialog product={product} companyId={companyId} defaultBranch={defaultBranch} onSaved={onSaved} trigger={<Button variant="ghost" size="icon" aria-label={`Editar ${product.name}`}><Pencil /></Button>} />
                      <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" aria-label={`Eliminar ${product.name}`} onClick={async () => {
                        if (!window.confirm(`¿Eliminar "${product.name}" y su historial de movimientos?`)) return;
                        try { await deleteProduct(product.id); await onSaved(); } catch { window.alert("No se pudo eliminar el producto"); }
                      }}><Trash2 /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            {products.length === 0 && <TableRow><TableCell colSpan={8} className="py-12 text-center text-muted-foreground">No encontramos productos con esos filtros.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function MovementsTable({ movements, byId }: { movements: Movement[]; byId: Map<string, Product> }) {
  return (
    <Card><CardContent className="overflow-x-auto p-0"><Table>
      <TableHeader><TableRow><TableHead>Fecha</TableHead><TableHead>Tipo</TableHead><TableHead>Producto</TableHead><TableHead className="text-right">Cantidad</TableHead><TableHead>Detalle</TableHead></TableRow></TableHeader>
      <TableBody>
        {movements.slice(0, 80).map((movement) => {
          const kind = movementKind(movement);
          return <TableRow key={movement.id}>
            <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(movement.date)}</TableCell>
            <TableCell><Badge className={movementClass[kind]}>{movementLabel[kind]}</Badge></TableCell>
            <TableCell className="min-w-44 font-medium">{byId.get(movement.productId)?.name ?? "Producto"}</TableCell>
            <TableCell className="text-right font-semibold">{movement.type === "entrada" ? "+" : "−"}{movement.qty}</TableCell>
            <TableCell className="min-w-44 text-muted-foreground">{movement.note}</TableCell>
          </TableRow>;
        })}
        {movements.length === 0 && <TableRow><TableCell colSpan={5} className="py-12 text-center text-muted-foreground">Aún no hay movimientos registrados.</TableCell></TableRow>}
      </TableBody>
    </Table></CardContent></Card>
  );
}

export function Dashboard({ profile, companies, onSwitchCompany, onAddCompany, data, onChanged, onSignOut }: {
  profile: Company;
  companies: Company[];
  onSwitchCompany: (id: string) => void;
  onAddCompany: () => void;
  data: { products: Product[]; movements: Movement[] };
  onChanged: () => Promise<void>;
  onSignOut: () => void;
}) {
  const { products, movements } = data;
  const [section, setSection] = useState<Section>("inicio");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("todas");
  const byId = useMemo(() => new Map(products.map((product) => [product.id, product])), [products]);
  const categories = useMemo(() => [...new Set(products.map((product) => product.category))].sort(), [products]);
  const defaultBranch = products[0]?.branch ?? "Almacén principal";
  const sales = movements.filter((movement) => movementKind(movement) === "venta");
  const saleTotal = sales.reduce((sum, movement) => sum + movement.qty * (byId.get(movement.productId)?.price ?? 0), 0);
  const saleUnits = sales.reduce((sum, movement) => sum + movement.qty, 0);
  const entries = movements.filter((movement) => movement.type === "entrada").reduce((sum, movement) => sum + movement.qty, 0);
  const exits = movements.filter((movement) => movement.type === "salida").reduce((sum, movement) => sum + movement.qty, 0);
  const totalStock = products.reduce((sum, product) => sum + product.stock, 0);
  const lowStock = products.filter((product) => visualStatus(product) !== "ok");
  const filtered = products.filter((product) =>
    (category === "todas" || product.category === category) &&
    `${product.sku} ${product.name} ${product.category}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const lastMovement = useMemo(() => {
    const result = new Map<string, string>();
    for (const movement of movements) {
      const previous = result.get(movement.productId);
      if (!previous || movement.date > previous) result.set(movement.productId, movement.date);
    }
    return result;
  }, [movements]);

  const saveMovement = async (movement: Parameters<typeof registerMovement>[0]): Promise<string | null> => {
    if (!byId.get(movement.productId)) return "Elige un producto";
    try { await registerMovement(movement); await onChanged(); return null; }
    catch (error) { return error instanceof Error ? error.message : "No se pudo guardar el movimiento"; }
  };

  const unitsWhere = (test: (movement: Movement) => boolean) => {
    const totals = new Map<string, number>();
    for (const movement of movements) if (test(movement)) totals.set(movement.productId, (totals.get(movement.productId) ?? 0) + movement.qty);
    return [...totals.entries()].map(([id, qty]) => ({ product: byId.get(id), qty })).sort((a, b) => b.qty - a.qty);
  };
  const toRow = ({ product, qty }: { product: Product | undefined; qty: number }): KpiRow => ({ id: product?.id ?? "otro", name: product?.name ?? "Producto", sub: product?.sku ?? "", qty: `${qty} ${product?.unit ?? "piezas"}` });
  const stockRows: KpiRow[] = [...products].sort((a, b) => b.stock - a.stock).map((p) => ({ id: p.id, name: p.name, sub: p.sku, qty: `${p.stock} ${p.unit ?? "piezas"}` }));
  const entryRows: KpiRow[] = unitsWhere((m) => movementKind(m) === "entrada").map(toRow);
  const exitRows: KpiRow[] = unitsWhere((m) => m.type === "salida").map(toRow);
  const saleRows: KpiRow[] = unitsWhere((m) => movementKind(m) === "venta").map(({ product, qty }) => ({ ...toRow({ product, qty }), extra: `Precio ${money(product?.price ?? 0)}\u00a0` }));

  const copy = sectionCopy[section];
  const summary = <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
    <Kpi icon={Boxes} label="Stock total" value={totalStock.toLocaleString("es-MX")} hint={`${products.length} productos en el catálogo`} dialog={{ title: "Existencias por producto", description: "Cantidad disponible de cada producto.", body: <KpiList rows={stockRows} empty="Aún no hay productos en el catálogo." /> }} />
    <Kpi icon={CircleDollarSign} label="Ventas" value={money(saleTotal)} hint={`${sales.length} ventas · ${saleUnits} unidades`} tone="success" dialog={{ title: "Ventas por producto", description: "Producto, cantidad vendida y precio.", body: <KpiList rows={saleRows} empty="Aún no hay ventas registradas." /> }} />
    <Kpi icon={ArrowDownToLine} label="Entradas" value={entries.toLocaleString("es-MX")} hint="Unidades recibidas" tone="info" dialog={{ title: "Entradas por producto", description: "Cantidad recibida de cada producto.", body: <KpiList rows={entryRows} empty="Aún no hay entradas registradas." /> }} />
    <Kpi icon={ArrowUpFromLine} label="Salidas" value={exits.toLocaleString("es-MX")} hint="Unidades, incluidas las ventas" tone="warning" dialog={{ title: "Salidas por producto", description: "Cantidad que salió de cada producto.", body: <KpiList rows={exitRows} empty="Aún no hay salidas registradas." /> }} />
  </div>;

  return (
    <SidebarProvider>
      <InventorySidebar section={section} onChange={setSection} profile={profile} companies={companies} onSwitchCompany={onSwitchCompany} onAddCompany={onAddCompany} onSignOut={onSignOut} />
      <SidebarInset>
        <header className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur">
          <div className="flex flex-wrap items-center gap-3 px-4 py-4 sm:px-6">
            <div className="relative min-w-44 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input aria-label="Buscar productos" value={query} onChange={(event) => { setQuery(event.target.value); if (event.target.value) setSection("inventario"); }} placeholder="Buscar por nombre o código…" className="h-10 bg-card pl-9" />
            </div>
            <Select value={category} onValueChange={(value) => { setCategory(value); if (value !== "todas") setSection("inventario"); }}>
              <SelectTrigger aria-label="Filtrar por categoría" className="h-10 w-full bg-card sm:w-48"><SelectValue placeholder="Categoría" /></SelectTrigger>
              <SelectContent><SelectItem value="todas">Todas las categorías</SelectItem>{categories.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent>
            </Select>
            <ExcelImport companyId={profile.id} defaultBranch={defaultBranch} existingSkus={new Set(products.map((p) => p.sku))} onSaved={onChanged} />
            <ProductDialog companyId={profile.id} defaultBranch={defaultBranch} onSaved={onChanged} trigger={<Button className="h-10"><Plus /><span className="hidden sm:inline">Agregar producto</span><span className="sm:hidden">Producto</span></Button>} />
          </div>
        </header>

        <div className="mx-auto w-full max-w-[1500px] space-y-6 p-4 sm:p-6 lg:p-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div><h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{copy.title}</h1><p className="mt-1 text-sm text-muted-foreground">{copy.description}</p></div>
            {section === "inicio" && lowStock.length > 0 && <Button variant="ghost" className="h-auto whitespace-normal bg-warning/20 px-3 py-1.5 text-warning-foreground hover:bg-warning/30" onClick={() => setSection("reportes")}><AlertTriangle className="size-3.5" />{lowStock.length} {lowStock.length === 1 ? "producto requiere" : "productos requieren"} atención · Ver reportes</Button>}
          </div>

          {section === "inicio" && <>
            {summary}
            <div className="grid gap-4 xl:grid-cols-[1.45fr_1fr]">
              <Card><CardHeader><CardTitle>Actividad de los últimos 7 días</CardTitle><CardDescription>Unidades de entrada y salida</CardDescription></CardHeader><CardContent><MovementChart movements={movements} /></CardContent></Card>
              <RecentMovements movements={movements} byId={byId} onViewAll={() => setSection("movimientos")} />
            </div>
          </>}

          {section === "inventario" && <ProductsTable companyId={profile.id} products={filtered} lastMovement={lastMovement} defaultBranch={defaultBranch} onSaved={onChanged} />}

          {section === "movimientos" && <>
            <div className="flex flex-wrap gap-2">
              <MovementDialog products={products} onSave={saveMovement} defaultKind="entrada" trigger={<Button><PackagePlus />Registrar entrada</Button>} />
              <MovementDialog products={products} onSave={saveMovement} defaultKind="salida" trigger={<Button variant="outline"><PackageMinus />Registrar salida</Button>} />
              <MovementDialog products={products} onSave={saveMovement} defaultKind="venta" trigger={<Button variant="outline"><ShoppingCart />Registrar venta</Button>} />
            </div>
            <MovementsTable movements={movements} byId={byId} />
          </>}

          {section === "ventas" && <>
            <div className="grid gap-4 sm:grid-cols-3">
              <Kpi icon={CircleDollarSign} label="Importe de ventas" value={money(saleTotal)} hint="Calculado con el precio actual" tone="success" />
              <Kpi icon={ShoppingCart} label="Productos vendidos" value={saleUnits.toLocaleString("es-MX")} hint={`${sales.length} operaciones registradas`} />
              <Kpi icon={FileText} label="Venta promedio" value={money(sales.length ? saleTotal / sales.length : 0)} hint="Por operación" tone="info" />
            </div>
            <MovementDialog products={products} onSave={saveMovement} defaultKind="venta" trigger={<Button className="w-fit"><ShoppingCart />Registrar venta</Button>} />
            <Card><CardContent className="overflow-x-auto p-0"><Table>
              <TableHeader><TableRow><TableHead>Fecha</TableHead><TableHead>Producto</TableHead><TableHead>Detalle</TableHead><TableHead className="text-right">Unidades</TableHead><TableHead className="text-right">Importe</TableHead></TableRow></TableHeader>
              <TableBody>{sales.slice(0, 80).map((movement) => {
                const product = byId.get(movement.productId);
                return <TableRow key={movement.id}><TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(movement.date)}</TableCell><TableCell className="min-w-44 font-medium">{product?.name ?? "Producto"}</TableCell><TableCell className="min-w-40 text-muted-foreground">{movement.note}</TableCell><TableCell className="text-right">{movement.qty}</TableCell><TableCell className="text-right font-semibold">{money(movement.qty * (product?.price ?? 0))}</TableCell></TableRow>;
              })}{sales.length === 0 && <TableRow><TableCell colSpan={5} className="py-12 text-center text-muted-foreground">Aún no hay ventas registradas.</TableCell></TableRow>}</TableBody>
            </Table></CardContent></Card>
          </>}

          {section === "compras" && (() => {
            const plan = products.map((p) => {
              const rate = dailyOutflow(p, movements);
              const reorder = Math.ceil(p.min + rate * p.leadTimeDays);
              const qty = p.stock <= reorder ? Math.max(0, p.max - p.stock) : 0;
              const days = coverageDays({ stock: p.stock, dailySales: rate });
              const orderIn = Number.isFinite(days) ? Math.max(0, days - p.leadTimeDays) : Infinity;
              return { p, rate, reorder, qty, days, orderIn };
            }).sort((a, b) => a.orderIn - b.orderIn);
            const toBuy = plan.filter((x) => x.qty > 0);
            return <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Kpi icon={ShoppingCart} label="Productos por comprar" value={String(toBuy.length)} hint="Llegaron a su punto de reorden" tone="warning" />
                <Kpi icon={CircleDollarSign} label="Inversión estimada" value={money(estimatedInvestment(toBuy.map((x) => ({ qty: x.qty, cost: x.p.cost }))))} hint="Con el costo registrado" tone="info" />
              </div>
              <Card><CardContent className="overflow-x-auto p-0"><Table>
                <TableHeader><TableRow><TableHead>Producto</TableHead><TableHead>Proveedor</TableHead><TableHead className="text-right">Costo</TableHead><TableHead className="text-right">Stock</TableHead><TableHead className="text-right">Salidas/día</TableHead><TableHead className="text-right">Entrega</TableHead><TableHead className="text-right">Alcanza para</TableHead><TableHead className="text-right">Punto de reorden</TableHead><TableHead>Pedir</TableHead><TableHead><span className="sr-only">Acciones</span></TableHead></TableRow></TableHeader>
                <TableBody>{plan.map(({ p, rate, reorder, qty, days, orderIn }) => <TableRow key={p.id}>
                  <TableCell className="min-w-44"><p className="font-medium">{p.name}</p><p className="text-xs text-muted-foreground">{p.sku}</p></TableCell>
                  <TableCell className="min-w-36">{p.supplier || "Sin proveedor"}</TableCell>
                  <TableCell className="whitespace-nowrap text-right">{money(p.cost)}<span className="block text-xs text-muted-foreground">{"\n"}</span></TableCell>
                  <TableCell className="text-right">{p.stock} {p.unit ?? "piezas"}</TableCell>
                  <TableCell className="text-right">{wholeOutflow(rate)}</TableCell>
                  <TableCell className="text-right whitespace-nowrap">{p.leadTimeDays} días</TableCell>
                  <TableCell className="text-right whitespace-nowrap">{Number.isFinite(days) ? `${days} días` : "Sin salidas"}</TableCell>
                  <TableCell className="text-right">{reorder}</TableCell>
                  <TableCell>{qty > 0 ? <Badge className={statusClass.agotado}>Comprar ya</Badge> : orderIn <= 7 ? <Badge className={statusClass.bajo}>En {orderIn} días</Badge> : <Badge className={statusClass.ok}>{Number.isFinite(orderIn) ? `En ${orderIn} días` : "No urgente"}</Badge>}</TableCell>
                  <TableCell><div className="flex">
                    <ProductDialog product={p} companyId={profile.id} defaultBranch={defaultBranch} onSaved={onChanged} trigger={<Button variant="ghost" size="icon" aria-label={`Editar ${p.name}`} title="Editar producto"><Pencil /></Button>} />
                    <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" aria-label={`Eliminar ${p.name}`} title="Eliminar producto" onClick={async () => {
                      if (!window.confirm(`¿Eliminar "${p.name}" y su historial de movimientos?`)) return;
                      try { await deleteProduct(p.id); await onChanged(); } catch { window.alert("No se pudo eliminar el producto"); }
                    }}><Trash2 /></Button>
                  </div></TableCell>
                </TableRow>)}{plan.length === 0 && <TableRow><TableCell colSpan={10} className="py-12 text-center text-muted-foreground">Agrega productos para generar el plan.</TableCell></TableRow>}</TableBody>
              </Table></CardContent></Card>
            </>;
          })()}

          {section === "reportes" && <div className="space-y-4">
            <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
              <Card><CardHeader><CardTitle>Entradas y salidas</CardTitle><CardDescription>Actividad de los últimos 14 días</CardDescription></CardHeader><CardContent><MovementChart movements={movements} days={14} /></CardContent></Card>
              <Card><CardHeader><CardTitle>Estado del inventario</CardTitle><CardDescription>Productos según su disponibilidad</CardDescription></CardHeader><CardContent className="space-y-5">
                {(["ok", "bajo", "agotado"] as VisualStatus[]).map((status) => {
                  const count = products.filter((product) => visualStatus(product) === status).length;
                  const list = products.filter((product) => visualStatus(product) === status);
                  return <Dialog key={status}><DialogTrigger asChild><button type="button" className="block w-full space-y-2 rounded-lg p-1 text-left hover:bg-muted/60" aria-label={`Ver productos: ${statusLabel[status]}`}><div className="flex items-center justify-between text-sm"><span className="flex items-center gap-2"><span className={`size-2 rounded-full ${status === "ok" ? "bg-success" : status === "bajo" ? "bg-warning" : "bg-destructive"}`} />{statusLabel[status]}</span><span className="font-semibold">{count}</span></div><Progress className={status === "ok" ? "bg-success/20 [&>div]:bg-success" : status === "bajo" ? "bg-warning/25 [&>div]:bg-warning" : "bg-destructive/15 [&>div]:bg-destructive"} value={(count / Math.max(products.length, 1)) * 100} /></button></DialogTrigger>
                    <DialogContent className="max-w-lg"><DialogHeader><DialogTitle className="flex items-center gap-2"><Badge className={statusClass[status]}>{statusLabel[status]}</Badge>{count} productos</DialogTitle><DialogDescription>Productos con estado “{statusLabel[status]}”.</DialogDescription></DialogHeader>
                      <ul className="max-h-80 divide-y overflow-auto">{list.map((p) => <li key={p.id} className="flex justify-between gap-3 py-2 text-sm"><span className="min-w-0"><span className="block truncate font-medium">{p.name}</span><span className="text-xs text-muted-foreground">{p.sku} · {p.category}</span></span><span className="shrink-0 text-right">{p.stock} {p.unit ?? "piezas"}<span className="block text-xs text-muted-foreground">mín. {p.min}</span></span></li>)}
                      {list.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">No hay productos en este estado.</li>}</ul>
                    </DialogContent></Dialog>;
                })}
              </CardContent></Card>
            </div>
            <Card><CardHeader><CardTitle>Existencias por categoría</CardTitle><CardDescription>Unidades disponibles en cada categoría</CardDescription></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((item) => {
                const stock = products.filter((product) => product.category === item).reduce((sum, product) => sum + product.stock, 0);
                return <div key={item} className="rounded-xl bg-muted/70 p-4"><p className="text-sm font-medium">{item}</p><p className="mt-1 font-display text-2xl font-bold">{stock.toLocaleString("es-MX")} <span className="text-sm font-normal text-muted-foreground">uds</span></p><Progress className="mt-3" value={(stock / Math.max(totalStock, 1)) * 100} /></div>;
              })}
              {categories.length === 0 && <p className="text-sm text-muted-foreground">Agrega productos para ver este reporte.</p>}
            </CardContent></Card>
          </div>}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
