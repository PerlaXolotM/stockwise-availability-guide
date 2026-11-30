import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProductDialog } from "@/components/inventory/ProductDialog";
import type { Product } from "@/lib/inventory";

const { updateProduct, addProduct } = vi.hoisted(() => ({ updateProduct: vi.fn().mockResolvedValue(undefined), addProduct: vi.fn().mockResolvedValue(undefined) }));
vi.mock("@/lib/inventory-db", () => ({ updateProduct, addProduct }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

const product: Product = { id: "p1", sku: "CAF-01", name: "Café", category: "Bebidas", branch: "Principal", stock: 8, min: 5, max: 50, cost: 20, price: 40, dailySales: 2, leadTimeDays: 3, online: false, supplier: "Proveedor anterior" };

describe("edición desde el plan de compras", () => {
  it("guarda proveedor, salidas enteras y entrega sin modificar existencias", async () => {
    const onSaved = vi.fn().mockResolvedValue(undefined);
    render(<ProductDialog product={product} companyId="c1" defaultBranch="Principal" onSaved={onSaved} trigger={<button>Editar</button>} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar" }));
    fireEvent.change(screen.getByLabelText("Proveedor"), { target: { value: "Distribuidora del Centro" } });
    fireEvent.change(screen.getByLabelText("Costo"), { target: { value: "35.5" } });
    fireEvent.change(screen.getByLabelText("Salidas/día estimadas"), { target: { value: "4" } });
    fireEvent.change(screen.getByLabelText("Entrega del proveedor (días)"), { target: { value: "7" } });
    fireEvent.submit(screen.getByRole("button", { name: "Guardar producto" }).closest("form") as HTMLFormElement);
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(updateProduct).toHaveBeenCalledWith("p1", expect.objectContaining({ supplier: "Distribuidora del Centro", dailySales: 4, leadTimeDays: 7, cost: 35.5 }));
    const details = updateProduct.mock.calls[0]?.[1];
    expect(details).toBeDefined();
    expect(details).not.toHaveProperty("stock");
    expect(addProduct).not.toHaveBeenCalled();
  });

  it("rechaza salidas decimales antes de guardar", async () => {
    render(<ProductDialog product={product} companyId="c1" defaultBranch="Principal" onSaved={vi.fn()} trigger={<button>Editar</button>} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar" }));
    fireEvent.change(screen.getByLabelText("Salidas/día estimadas"), { target: { value: "1.5" } });
    fireEvent.submit(screen.getByRole("button", { name: "Guardar producto" }).closest("form") as HTMLFormElement);
    expect(updateProduct).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });
});