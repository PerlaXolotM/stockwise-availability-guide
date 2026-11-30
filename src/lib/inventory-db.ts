import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { buildDemo } from "./demo-data";
import type { Company, Movement, Product, Profile, Stage, Unit } from "./inventory";

type ProductRow = Database["public"]["Tables"]["products"]["Row"];

const toProduct = (r: ProductRow): Product => ({
  id: r.id, sku: r.sku, name: r.name, category: r.category, branch: r.branch, stock: r.stock, min: r.min, max: r.max,
  cost: Number(r.cost), price: Number(r.price), dailySales: Number(r.daily_sales), leadTimeDays: r.lead_time_days, online: r.online,
  unit: r.unit as Unit,
  supplier: r.supplier,
  ...(r.stage ? { stage: r.stage as Stage } : {}),
});

export async function loadCompanies(userId: string): Promise<Company[]> {
  const { data, error } = await supabase.from("companies").select("*").eq("user_id", userId).order("created_at");
  if (error) throw error;
  return data.map((c) => ({ id: c.id, company: c.company, sector: c.sector, size: c.size as Profile["size"], branches: c.branches, online: c.online, manufactures: c.manufactures }));
}

export async function loadInventory(companyId: string): Promise<{ products: Product[]; movements: Movement[] }> {
  const [p, m] = await Promise.all([
    supabase.from("products").select("*").eq("company_id", companyId).order("created_at"),
    supabase.from("movements").select("*, products!inner(company_id)").eq("products.company_id", companyId).order("date", { ascending: false }).limit(500),
  ]);
  if (p.error) throw p.error;
  if (m.error) throw m.error;
  return {
    products: p.data.map(toProduct),
    movements: m.data.map((r) => ({ id: r.id, productId: r.product_id, type: r.type as Movement["type"], qty: r.qty, note: r.note, date: r.date })),
  };
}

/** Creates a company from the survey answers; with demo=true also fills it with sample products and movements. */
export async function saveCompany(userId: string, profile: Profile, demo: boolean): Promise<string> {
  const { data: company, error } = await supabase.from("companies").insert({ user_id: userId, ...profile }).select("id").single();
  if (error) throw error;
  if (!demo) return company.id;
  const d = buildDemo(profile);
  const { data: rows, error: e1 } = await supabase.from("products").insert(d.products.map((p) => ({
    sku: p.sku, name: p.name, category: p.category, branch: p.branch, stock: p.stock, min: p.min, max: p.max, cost: p.cost,
    price: p.price, daily_sales: p.dailySales, lead_time_days: p.leadTimeDays, online: p.online, stage: p.stage ?? null, company_id: company.id,
  }))).select("id, sku");
  if (e1) throw e1;
  const idBySku = new Map(rows.map((r) => [r.sku, r.id]));
  const skuById = new Map(d.products.map((p) => [p.id, p.sku]));
  const movs = d.movements.flatMap((m) => { const id = idBySku.get(skuById.get(m.productId) ?? ""); return id ? [{ product_id: id, type: m.type, qty: m.qty, note: m.note, date: m.date }] : []; });
  const { error: e2 } = await supabase.from("movements").insert(movs);
  if (e2) throw e2;
  return company.id;
}

export async function registerMovement(m: { productId: string; type: Movement["type"]; qty: number; note: string }) {
  const { error } = await supabase.rpc("register_movement", { _product_id: m.productId, _type: m.type, _qty: m.qty, _note: m.note });
  if (error) throw new Error(error.message);
}

export async function addProduct(companyId: string, p: Omit<Product, "id">) {
  const { error } = await supabase.from("products").insert({
    sku: p.sku, name: p.name, category: p.category, branch: p.branch, stock: p.stock, min: p.min, max: p.max, cost: p.cost,
    price: p.price, daily_sales: p.dailySales, lead_time_days: p.leadTimeDays, online: p.online, stage: p.stage ?? null, unit: p.unit ?? "piezas", company_id: companyId,
    supplier: p.supplier ?? "",
  });
  if (error) throw new Error(error.message);
}

/** Edits catalog details only; stock always changes through register_movement. */
export async function updateProduct(id: string, p: Pick<Product, "sku" | "name" | "category" | "min" | "max" | "cost" | "price" | "unit" | "supplier" | "dailySales" | "leadTimeDays">) {
  const { error } = await supabase.from("products").update({
    sku: p.sku, name: p.name, category: p.category, min: p.min, max: p.max, price: p.price, unit: p.unit ?? "piezas",
    supplier: p.supplier ?? "", daily_sales: p.dailySales, lead_time_days: p.leadTimeDays, cost: p.cost,
  }).eq("id", id);
  if (error) throw new Error(error.message);
}

/** Deletes a product; its movements are removed with it. */
export async function deleteProduct(id: string) {
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
