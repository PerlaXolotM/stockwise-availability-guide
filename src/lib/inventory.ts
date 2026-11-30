export type Stage = "materia" | "componente" | "proceso" | "terminado";
export type Status = "agotado" | "bajo" | "ok" | "sobrestock";

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  branch: string;
  stock: number;
  min: number;
  max: number;
  cost: number;
  price: number;
  dailySales: number;
  leadTimeDays: number;
  online: boolean;
  stage?: Stage;
  unit?: Unit;
  supplier?: string;
}

export const units = ["piezas", "kg", "gr", "litros", "cajas"] as const;
export type Unit = (typeof units)[number];
export const unitLabel: Record<Unit, string> = { piezas: "Pzas", kg: "Kg", gr: "gr", litros: "Litros", cajas: "Cajas" };

export function estimatedInvestment(items: { qty: number; cost: number }[]): number {
  return items.reduce((sum, item) => sum + item.qty * item.cost, 0);
}

export interface Movement {
  id: string;
  productId: string;
  type: "entrada" | "salida";
  qty: number;
  date: string; // ISO
  note: string;
}

export type MovementKind = "entrada" | "salida" | "venta";

/** Sales are outgoing movements identified by their sale/order note. */
export function movementKind(m: Pick<Movement, "type" | "note">): MovementKind {
  if (m.type === "entrada") return "entrada";
  return /venta|pedido/i.test(m.note) ? "venta" : "salida";
}

export interface Profile {
  company: string;
  sector: string;
  size: "pequeña" | "mediana" | "grande";
  branches: number;
  online: boolean;
  manufactures: boolean;
}

export interface Company extends Profile {
  id: string;
}

export interface Modules {
  general: true;
  retail: boolean;
  manufacturing: boolean;
}

/** Which inventory modules a company needs, based on the survey. */
export function modulesFor(p: Profile): Modules {
  return { general: true, retail: p.online || p.branches > 1, manufacturing: p.manufactures };
}

export function statusOf(p: Pick<Product, "stock" | "min" | "max">): Status {
  if (p.stock <= 0) return "agotado";
  if (p.stock <= p.min) return "bajo";
  if (p.stock > p.max) return "sobrestock";
  return "ok";
}

/** Stock level at which a purchase must be placed so it arrives before hitting the minimum. */
export function reorderPoint(p: Pick<Product, "min" | "dailySales" | "leadTimeDays">): number {
  return Math.ceil(p.min + p.dailySales * p.leadTimeDays);
}

/** Units to buy now to refill up to the maximum, or 0 when no purchase is needed yet. */
export function suggestedPurchase(p: Product): number {
  if (p.stock > reorderPoint(p)) return 0;
  return Math.max(0, p.max - p.stock);
}

/** Days the current stock lasts at the current sales rate (Infinity when nothing sells). */
export function coverageDays(p: Pick<Product, "stock" | "dailySales">): number {
  if (p.dailySales <= 0) return Infinity;
  return Math.floor(p.stock / p.dailySales);
}

/** Applies a movement to stock; a sale can never take stock below zero. */
export function applyMovement(stock: number, type: Movement["type"], qty: number): number {
  if (qty <= 0) throw new Error("La cantidad debe ser mayor a cero");
  if (type === "entrada") return stock + qty;
  if (qty > stock) throw new Error("No hay existencias suficientes");
  return stock - qty;
}

export const statusLabel: Record<Status, string> = {
  agotado: "Agotado",
  bajo: "Stock bajo",
  ok: "Disponible",
  sobrestock: "Sobrestock",
};

export const stageLabel: Record<Stage, string> = {
  materia: "Materias primas",
  componente: "Componentes",
  proceso: "En proceso",
  terminado: "Terminados",
};

export const money = (n: number) =>
  n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });

/** Average daily outflow (sales + other exits) over the last `days` days; falls back to the product's estimate when there is no history. */
export function dailyOutflow(p: Pick<Product, "id" | "dailySales">, movements: Pick<Movement, "productId" | "type" | "qty" | "date">[], days = 30, now = Date.now()): number {
  const since = now - days * 86400000;
  const out = movements.filter((m) => m.productId === p.id && m.type === "salida" && new Date(m.date).getTime() >= since).reduce((s, m) => s + m.qty, 0);
  return out > 0 ? out / days : p.dailySales;
}

/** Whole-number display for the purchase table; calculations keep the exact average. */
export function wholeOutflow(rate: number): number {
  return Math.ceil(Math.max(0, rate));
}

export function validDailySales(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}
