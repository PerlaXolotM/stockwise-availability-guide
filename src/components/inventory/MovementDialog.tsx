import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Movement, Product } from "@/lib/inventory";

export function MovementDialog({ products, onSave, defaultType = "entrada", trigger }: {
  products: Product[]; onSave: (m: Omit<Movement, "id" | "date">) => Promise<string | null>;
  defaultType?: Movement["type"]; trigger: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState(defaultType);
  const [productId, setProductId] = useState("");
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); setError(null); }}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Registrar movimiento</DialogTitle></DialogHeader>
        <form className="space-y-4" onSubmit={async (e) => {
          e.preventDefault();
          const err = await onSave({ type, productId, qty: Number(qty), note: note || (type === "entrada" ? "Compra a proveedor" : "Venta") });
          if (err) return setError(err);
          setOpen(false); setQty(""); setNote(""); setProductId("");
        }}>
          <div className="grid grid-cols-2 gap-2">
            {(["entrada", "salida"] as const).map((t) => (
              <Button key={t} type="button" variant={type === t ? "default" : "outline"} onClick={() => setType(t)}>
                {t === "entrada" ? "Entrada (compra)" : "Salida (venta)"}
              </Button>
            ))}
          </div>
          <div className="space-y-2"><Label>Producto</Label>
            <Select value={productId} onValueChange={setProductId}>
              <SelectTrigger aria-label="Producto"><SelectValue placeholder="Elige un producto" /></SelectTrigger>
              <SelectContent>{products.map((p) => <SelectItem key={p.id} value={p.id}>{p.name} · {p.branch} ({p.stock})</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-2"><Label htmlFor="qty">Cantidad</Label><Input id="qty" type="number" min={1} value={qty} onChange={(e) => setQty(e.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="note">Nota (opcional)</Label><Input id="note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Proveedor, folio, pedido…" /></div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full" disabled={!productId || !qty}>Guardar</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
