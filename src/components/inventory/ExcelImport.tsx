import { useState } from "react";
import * as XLSX from "xlsx";
import { FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { units, type Product, type Unit } from "@/lib/inventory";
import { addProduct } from "@/lib/inventory-db";

type Row = Omit<Product, "id">;
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
const cols: Record<string, string[]> = {
  sku: ["codigo", "sku", "clave"], name: ["nombre", "producto"], category: ["categoria"], unit: ["unidad"],
  min: ["minimo", "stock minimo"], max: ["maximo", "stock maximo"], price: ["precio"], cost: ["costo"],
  leadTimeDays: ["tiempo de entrega", "entrega (dias)", "dias de entrega"], dailySales: ["ventas diarias", "venta diaria"],
};

function parse(grid: unknown[][], branch: string): { rows: Row[]; errors: string[] } {
  const head = (grid[0] ?? []).map((h) => norm(String(h ?? "")));
  const idx = (k: string) => head.findIndex((h) => cols[k].includes(h));
  const at = Object.fromEntries(Object.keys(cols).map((k) => [k, idx(k)]));
  if (at.sku < 0 || at.name < 0) return { rows: [], errors: ["La hoja necesita las columnas “Código” y “Nombre”."] };
  const rows: Row[] = [], errors: string[] = [];
  grid.slice(1).forEach((r, i) => {
    const get = (k: string) => (at[k] >= 0 ? r[at[k]] : undefined);
    const num = (k: string, d: number) => { const n = Number(get(k)); return get(k) === undefined || get(k) === "" || Number.isNaN(n) ? d : n; };
    const sku = String(get("sku") ?? "").trim(), name = String(get("name") ?? "").trim();
    if (!sku && !name) return;
    if (!sku || !name) { errors.push(`Fila ${i + 2}: falta código o nombre`); return; }
    const u = norm(String(get("unit") ?? "piezas")) as Unit;
    rows.push({ sku, name, category: String(get("category") ?? "General").trim() || "General", branch, stock: 0,
      min: num("min", 0), max: num("max", 0), cost: num("cost", 0), price: num("price", 0), dailySales: num("dailySales", 0),
      leadTimeDays: num("leadTimeDays", 7), online: false, unit: units.includes(u) ? u : "piezas" });
  });
  return { rows, errors };
}

export function ExcelImport({ companyId, defaultBranch, existingSkus, onSaved }: { companyId: string; defaultBranch: string; existingSkus: Set<string>; onSaved: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<{ rows: Row[]; errors: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const onFile = async (file?: File) => {
    setMsg(null); setResult(null);
    if (!file) return;
    if (file.size > 5_000_000) { setMsg("El archivo es demasiado grande (máx. 5 MB)."); return; }
    const wb = XLSX.read(await file.arrayBuffer());
    const grid = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: "", raw: true });
    setResult(parse(grid, defaultBranch));
  };
  const fresh = result?.rows.filter((r) => !existingSkus.has(r.sku)) ?? [];
  const save = async () => {
    setBusy(true);
    let ok = 0; const fails: string[] = [];
    for (const r of fresh) { try { await addProduct(companyId, r); ok++; } catch { fails.push(r.sku); } }
    await onSaved(); setBusy(false); setResult(null);
    setMsg(`Se agregaron ${ok} productos.${fails.length ? ` No se pudieron guardar: ${fails.join(", ")}.` : ""}`);
  };
  const template = () => {
    const ws = XLSX.utils.aoa_to_sheet([["Código", "Nombre", "Categoría", "Unidad", "Mínimo", "Máximo", "Precio", "Costo", "Tiempo de entrega"], ["CAF-001", "Café molido 500 g", "Abarrotes", "piezas", 10, 60, 120, 80, 5]]);
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Productos"); XLSX.writeFile(wb, "plantilla-productos.xlsx");
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setResult(null); setMsg(null); } }}>
      <DialogTrigger asChild><Button variant="outline" className="h-10"><FileSpreadsheet /><span className="hidden sm:inline">Importar Excel</span></Button></DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Agregar productos desde Excel</DialogTitle>
          <DialogDescription>Usa columnas como Código, Nombre, Categoría, Unidad, Mínimo, Máximo, Precio, Costo y Tiempo de entrega. El stock inicia en cero y se carga con entradas.</DialogDescription></DialogHeader>
        <input type="file" accept=".xlsx,.xls,.csv" aria-label="Archivo de Excel" onChange={(e) => onFile(e.target.files?.[0])} className="text-sm" />
        <Button variant="link" className="h-auto w-fit p-0" onClick={template}>Descargar plantilla</Button>
        {result && <div className="space-y-2 text-sm">
          <p><b>{fresh.length}</b> productos nuevos · {result.rows.length - fresh.length} ya existían (se omiten) · {result.errors.length} filas con error</p>
          {result.errors.slice(0, 5).map((e) => <p key={e} className="text-destructive">{e}</p>)}
          <ul className="max-h-40 overflow-auto rounded-lg bg-muted/60 p-2">{fresh.slice(0, 20).map((r) => <li key={r.sku}>{r.sku} · {r.name} · {r.category} · {r.unit}</li>)}</ul>
        </div>}
        {msg && <p className="text-sm">{msg}</p>}
        <DialogFooter><Button disabled={!fresh.length || busy} onClick={save}>{busy ? "Guardando…" : `Agregar ${fresh.length} productos`}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
