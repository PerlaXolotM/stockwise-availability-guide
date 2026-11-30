import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MovementDialog } from "@/components/inventory/MovementDialog";
import type { Product } from "@/lib/inventory";

// Native selects keep the test focused on movement validation rather than portal behavior.
vi.mock("@/components/ui/select", () => ({
  Select: ({ value, onValueChange, children }: { value: string; onValueChange: (value: string) => void; children: React.ReactNode }) => <select aria-label="Producto" value={value} onChange={(event) => onValueChange(event.target.value)}><option value="">Elegir</option>{children}</select>,
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  SelectItem: ({ value, children }: { value: string; children: React.ReactNode }) => <option value={value}>{children}</option>,
}));
afterEach(cleanup);
const product: Product = { id: "kg1", sku: "CAFE", name: "Café", category: "Bebidas", branch: "Principal", stock: 10, min: 5, max: 50, cost: 20, price: 40, dailySales: 2, leadTimeDays: 3, online: false, unit: "kg" };

it("selecciona la unidad del catálogo y guarda la cantidad sin convertir stock", async () => {
  const onSave = vi.fn().mockResolvedValue(null);
  render(<MovementDialog products={[product]} onSave={onSave} trigger={<button>Registrar</button>} />);
  fireEvent.click(screen.getByRole("button", { name: "Registrar" }));
  fireEvent.change(screen.getByLabelText("Producto"), { target: { value: "kg1" } });
  expect(screen.getByLabelText("Unidad")).toHaveValue("kg");
  fireEvent.change(screen.getByLabelText("Cantidad"), { target: { value: "3" } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar movimiento" }));
  await waitFor(() => expect(onSave).toHaveBeenCalledWith({ productId: "kg1", type: "entrada", qty: 3, note: "Compra a proveedor" }));
});

it("no mezcla unidades distintas de las existencias del producto", () => {
  const onSave = vi.fn();
  render(<MovementDialog products={[product]} onSave={onSave} trigger={<button>Registrar</button>} />);
  fireEvent.click(screen.getByRole("button", { name: "Registrar" }));
  fireEvent.change(screen.getByLabelText("Producto"), { target: { value: "kg1" } });
  fireEvent.change(screen.getByLabelText("Unidad"), { target: { value: "cajas" } });
  fireEvent.change(screen.getByLabelText("Cantidad"), { target: { value: "3" } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar movimiento" }));
  expect(onSave).not.toHaveBeenCalled();
  expect(screen.getByRole("alert")).toBeInTheDocument();
});