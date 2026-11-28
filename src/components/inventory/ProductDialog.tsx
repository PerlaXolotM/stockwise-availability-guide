import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addProduct } from "@/lib/inventory-db";
import { stageLabel, type Stage } from "@/lib/inventory";

const fields = [
  ["name", "Nombre", "text"], ["sku", "SKU / código", "text"], ["category", "Categoría", "text"], ["branch", "Sucursal o almacén", "text"],
  ["stock", "Existencia actual", "number"], ["min", "Nivel mínimo", "number"], ["max", "Nivel máximo", "number"], ["dailySales", "Ventas por día (promedio)", "number"],
  ["leadTimeDays", "Días de entrega del proveedor", "number"], ["cost", "Costo unitario", "number"], ["price", "Precio de venta", "number"],
] as const;

export function ProductDialog({ trigger, defaultBranch, manufacturing, onSaved }: { trigger: React.ReactNode; defaultBranch: string; manufacturing: boolean; onSaved: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState<Record<string, string>>({ branch: defaultBranch, leadTimeDays: "3" });
  const [stage, setStage] = useState<Stage | "">("");
  const [error, setError] = useState<string | null>(null);
  const num = (k: string) => Number(v[k] ?? 0) || 0;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Nuevo producto</DialogTitle></DialogHeader>
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={async (e) => {
          e.preventDefault(); setError(null);
          if (num("max") < num("min")) return setError("El máximo debe ser mayor o igual al mínimo");
          try {
            await addProduct({ name: v["name"] ?? "", sku: v["sku"] ?? "", category: v["category"] ?? "", branch: v["branch"] || defaultBranch,
              stock: num("stock"), min: num("min"), max: num("max"), dailySales: num("dailySales"), leadTimeDays: num("leadTimeDays"),
              cost: num("cost"), price: num("price"), online: false, ...(stage ? { stage } : {}) });
            await onSaved(); setOpen(false); setV({ branch: defaultBranch, leadTimeDays: "3" });
          } catch (err) { setError(err instanceof Error ? err.message : "Error"); }
        }}>
          {fields.map(([k, label, type]) => (
            <div key={k} className="space-y-1.5"><Label htmlFor={`f-${k}`}>{label}</Label>
              <Input id={`f-${k}`} type={type} min={0} step="any" required={k === "name" || k === "sku"} value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></div>
          ))}
          {manufacturing && <div className="space-y-1.5"><Label htmlFor="f-stage">Etapa de manufactura</Label>
            <select id="f-stage" className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" value={stage} onChange={(e) => setStage(e.target.value as Stage | "")}>
              <option value="">No aplica</option>{(Object.keys(stageLabel) as Stage[]).map((s) => <option key={s} value={s}>{stageLabel[s]}</option>)}
            </select></div>}
          {error && <p className="text-sm text-destructive sm:col-span-2">{error}</p>}
          <Button type="submit" className="sm:col-span-2">Guardar producto</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
