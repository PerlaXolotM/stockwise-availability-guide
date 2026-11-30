import { describe, expect, it } from "vitest";
import { applyMovement, estimatedInvestment, modulesFor, movementKind, statusOf, suggestedPurchase, type Product } from "../lib/inventory";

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

import { dailyOutflow, wholeOutflow, validDailySales } from "../lib/inventory";
describe("plan de compras", () => {
  it("vincula la inversión a las cantidades sugeridas y al costo unitario editable", () => {
    const qty = suggestedPurchase({ ...base, stock: 30 });
    expect(estimatedInvestment([{ qty, cost: 20 }])).toBe(1400);
    expect(estimatedInvestment([{ qty, cost: 35.5 }])).toBe(2485);
    expect(estimatedInvestment([{ qty: 0, cost: 100 }])).toBe(0);
  });
  it("muestra salidas enteras sin perder la precisión del promedio usado para comprar", () => {
    expect(wholeOutflow(1.5)).toBe(2);
    expect(wholeOutflow(0)).toBe(0);
    expect(wholeOutflow(3)).toBe(3);
  });
  it("solo acepta enteros no negativos en la estimación de salidas", () => {
    expect(validDailySales(2)).toBe(true);
    expect(validDailySales(0)).toBe(true);
    expect(validDailySales(1.5)).toBe(false);
    expect(validDailySales(-1)).toBe(false);
    expect(validDailySales(NaN)).toBe(false);
  });
  const now = Date.parse("2026-01-31T00:00:00Z");
  it("promedia ventas y salidas de los últimos 30 días", () => {
    const ms = [
      { productId: "1", type: "salida" as const, qty: 30, date: "2026-01-20T00:00:00Z" },
      { productId: "1", type: "salida" as const, qty: 30, date: "2026-01-25T00:00:00Z" },
      { productId: "1", type: "entrada" as const, qty: 500, date: "2026-01-25T00:00:00Z" },
      { productId: "1", type: "salida" as const, qty: 999, date: "2025-11-01T00:00:00Z" },
    ];
    expect(dailyOutflow(base, ms, 30, now)).toBe(2);
  });
  it("usa la estimación del producto si no hay historial", () => {
    expect(dailyOutflow(base, [], 30, now)).toBe(5);
  });
});
