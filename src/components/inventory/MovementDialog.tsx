import { useState, type ReactNode } from "react";
import { PackageMinus, PackagePlus, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Movement, MovementKind, Product } from "@/lib/inventory";

const kinds = [
  { id: "entrada" as const, label: "Entrada", icon: PackagePlus },
  { id: "salida" as const, label: "Salida", icon: PackageMinus },
  { id: "venta" as const, label: "Venta", icon: ShoppingCart },
];

export function MovementDialog({ products, onSave, defaultKind = "entrada", trigger }: {
  products: Product[];
  onSave: (movement: Omit<Movement, "id" | "date">) => Promise<string | null>;
  defaultKind?: MovementKind;
  trigger: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<MovementKind>(defaultKind);
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const changeOpen = (next: boolean) => {
    setOpen(next);
    setError(null);
    if (next) setKind(defaultKind);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const detail = note.trim();
    const finalNote = kind === "entrada"
      ? detail || "Compra a proveedor"
      : kind === "venta"
        ? `Venta${detail ? ` · ${detail}` : " en mostrador"}`
        : detail || "Salida de almacén";
    setSaving(true);
    const result = await onSave({ type: kind === "entrada" ? "entrada" : "salida", productId, qty: Number(quantity), note: finalNote });
    setSaving(false);
    if (result) return setError(result);
    setOpen(false);
    setQuantity("");
    setNote("");
    setProductId("");
  };

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="rounded-2xl">
        <DialogHeader><DialogTitle>Registrar movimiento</DialogTitle><DialogDescription>El stock se actualizará al guardar.</DialogDescription></DialogHeader>
        <form className="space-y-4" onSubmit={submit}>
          <div className="grid grid-cols-3 gap-2">
            {kinds.map(({ id, label, icon: Icon }) => (
              <Button key={id} type="button" variant={kind === id ? "default" : "outline"} onClick={() => setKind(id)} className="px-2">
                <Icon />{label}
              </Button>
            ))}
          </div>
          <div className="space-y-2">
            <Label>Producto</Label>
            <Select value={productId} onValueChange={setProductId}>
              <SelectTrigger aria-label="Producto"><SelectValue placeholder="Elige un producto" /></SelectTrigger>
              <SelectContent>{products.map((product) => <SelectItem key={product.id} value={product.id}>{product.name} · {product.stock} uds</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-2"><Label htmlFor="movement-quantity">Cantidad</Label><Input id="movement-quantity" type="number" min={1} step={1} required value={quantity} onChange={(event) => setQuantity(event.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="movement-note">Detalle (opcional)</Label><Input id="movement-note" value={note} onChange={(event) => setNote(event.target.value)} placeholder={kind === "entrada" ? "Proveedor o folio" : kind === "venta" ? "Pedido o folio" : "Motivo de la salida"} /></div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full" disabled={!productId || !quantity || saving}>{saving ? "Guardando…" : "Guardar movimiento"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
