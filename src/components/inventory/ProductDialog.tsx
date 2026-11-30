import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addProduct, updateProduct } from "@/lib/inventory-db";
import { units, validDailySales, type Product, type Unit } from "@/lib/inventory";

type FormValues = { sku: string; name: string; category: string; min: string; max: string; cost: string; price: string; unit: Unit; supplier: string; dailySales: string; leadTimeDays: string };

const blankForm: FormValues = { sku: "", name: "", category: "", min: "5", max: "50", cost: "0", price: "", unit: "piezas", supplier: "", dailySales: "0", leadTimeDays: "3" };
const formFor = (product?: Product): FormValues => product ? {
  sku: product.sku,
  name: product.name,
  category: product.category,
  min: String(product.min),
  max: String(product.max),
  cost: String(product.cost),
  price: String(product.price),
  unit: product.unit ?? "piezas",
  supplier: product.supplier ?? "",
  dailySales: String(Math.ceil(product.dailySales)),
  leadTimeDays: String(product.leadTimeDays),
} : blankForm;

const fields = [
  ["sku", "Código", "text"],
  ["name", "Nombre", "text"],
  ["category", "Categoría", "text"],
  ["supplier", "Proveedor", "text"],
  ["dailySales", "Salidas/día estimadas", "number"],
  ["leadTimeDays", "Entrega del proveedor (días)", "number"],
  ["min", "Stock mínimo", "number"],
  ["max", "Stock máximo", "number"],
  ["cost", "Costo", "number"],
  ["price", "Precio de venta", "number"],
] as const;

export function ProductDialog({ trigger, defaultBranch, companyId, product, onSaved }: {
  companyId: string;
  trigger: ReactNode;
  defaultBranch: string;
  product?: Product;
  onSaved: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<FormValues>(() => formFor(product));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const number = (key: "min" | "max" | "cost" | "price" | "dailySales" | "leadTimeDays") => Number(values[key]) || 0;

  const changeOpen = (next: boolean) => {
    setOpen(next);
    if (next) { setValues(formFor(product)); setError(null); }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!values.cost.trim() || !Number.isFinite(Number(values.cost)) || Number(values.cost) < 0) return setError("El costo debe ser un número mayor o igual a cero");
    if (number("max") < number("min")) return setError("El stock máximo debe ser mayor o igual al mínimo");
    if (!validDailySales(Number(values.dailySales))) return setError("Las salidas deben ser un número entero mayor o igual a cero");
    if (!validDailySales(Number(values.leadTimeDays))) return setError("La entrega debe ser un número entero de días mayor o igual a cero");
    const details = {
      sku: values.sku.trim(),
      name: values.name.trim(),
      category: values.category.trim(),
      min: number("min"),
      max: number("max"),
      cost: number("cost"),
      price: number("price"),
      unit: values.unit,
      supplier: values.supplier.trim(),
      dailySales: number("dailySales"),
      leadTimeDays: number("leadTimeDays"),
    };
    setSaving(true);
    try {
      if (product) {
        await updateProduct(product.id, details);
      } else {
        await addProduct(companyId, {
          ...details,
          branch: defaultBranch,
          stock: 0,
          online: false,
        });
      }
      await onSaved();
      setOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar el producto");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl">
        <DialogHeader>
          <DialogTitle>{product ? "Editar producto" : "Agregar producto"}</DialogTitle>
          <DialogDescription>{product ? "Actualiza los datos del catálogo." : "El producto inicia sin existencias; registra una entrada para agregar stock."}</DialogDescription>
        </DialogHeader>
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={submit}>
          {fields.map(([key, label, type]) => (
            <div key={key} className={`space-y-1.5 ${key === "name" || key === "category" ? "sm:col-span-2" : ""}`}>
              <Label htmlFor={`product-${key}`}>{label}</Label>
              <Input
                id={`product-${key}`}
                type={type}
                min={type === "number" ? 0 : undefined}
                step={key === "dailySales" || key === "leadTimeDays" ? "1" : type === "number" ? "any" : undefined}
                required={key !== "supplier"}
                value={values[key]}
                onChange={(event) => setValues({ ...values, [key]: event.target.value })}
              />
            </div>
          ))}
          <div className="space-y-1.5">
            <Label htmlFor="product-unit">Unidad</Label>
            <select id="product-unit" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={values.unit} onChange={(event) => setValues({ ...values, unit: event.target.value as Unit })}>
              {units.map((unit) => <option key={unit} value={unit}>{unit}</option>)}
            </select>
          </div>
          {product && <p className="rounded-xl bg-muted p-3 text-xs text-muted-foreground sm:col-span-2">Existencias actuales: <strong className="text-foreground">{product.stock} {product.unit ?? "piezas"}</strong>. Para cambiarlas, registra una entrada, salida o venta.</p>}
          {error && <p role="alert" className="text-sm text-destructive sm:col-span-2">{error}</p>}
          <Button type="submit" className="sm:col-span-2" disabled={saving}>{saving ? "Guardando…" : "Guardar producto"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
