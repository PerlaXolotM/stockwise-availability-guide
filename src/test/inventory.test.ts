import { describe, expect, it } from "vitest";
import { applyMovement, modulesFor, movementKind, statusOf, suggestedPurchase, type Product } from "../lib/inventory";

const base: Product = { id: "1", sku: "A", name: "A", category: "c", branch: "b", stock: 50, min: 10, max: 100, cost: 1, price: 2, dailySales: 5, leadTimeDays: 4, online: false };

describe("inventario", () => {
  it("clasifica el estado del stock", () => {
    expect(statusOf({ stock: 0, min: 10, max: 100 })).toBe("agotado");
    expect(statusOf({ stock: 10, min: 10, max: 100 })).toBe("bajo");
    expect(statusOf({ stock: 101, min: 10, max: 100 })).toBe("sobrestock");
    expect(statusOf({ stock: 50, min: 10, max: 100 })).toBe("ok");
  });
  it("sugiere comprar hasta el máximo al llegar al punto de reorden", () => {
    expect(suggestedPurchase({ ...base, stock: 30 })).toBe(70); // reorden = 10 + 5*4 = 30
    expect(suggestedPurchase({ ...base, stock: 31 })).toBe(0);
  });
  it("no permite vender más de lo que hay", () => {
    expect(applyMovement(5, "entrada", 3)).toBe(8);
    expect(() => applyMovement(5, "salida", 6)).toThrow();
  });
  it("distingue ventas de otras salidas", () => {
    expect(movementKind({ type: "salida", note: "Venta en mostrador" })).toBe("venta");
    expect(movementKind({ type: "salida", note: "Salida por merma" })).toBe("salida");
    expect(movementKind({ type: "entrada", note: "Compra a proveedor" })).toBe("entrada");
  });
  it("activa módulos según la encuesta", () => {
    const m = modulesFor({ company: "x", sector: "x", size: "pequeña", branches: 1, online: true, manufactures: false });
    expect(m.retail).toBe(true);
    expect(m.manufacturing).toBe(false);
  });
});
