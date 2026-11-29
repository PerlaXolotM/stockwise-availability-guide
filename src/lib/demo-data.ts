import type { Movement, Product, Profile, Stage } from "./inventory";

const catalog: Record<string, [string, string][]> = {
  Restaurante: [["Harina de trigo 25kg", "Abarrotes"], ["Aceite de oliva 5L", "Abarrotes"], ["Queso mozzarella 1kg", "Lácteos"], ["Tomate saladet kg", "Verduras"], ["Refresco 600ml", "Bebidas"], ["Servilletas paquete", "Desechables"], ["Pechuga de pollo kg", "Carnes"], ["Café en grano 1kg", "Bebidas"]],
  Farmacia: [["Paracetamol 500mg", "Analgésicos"], ["Ibuprofeno 400mg", "Analgésicos"], ["Amoxicilina 500mg", "Antibióticos"], ["Alcohol 70% 1L", "Curación"], ["Gasas estériles", "Curación"], ["Suero oral", "Hidratación"], ["Vitamina C 1g", "Vitaminas"], ["Cubrebocas caja 50", "Protección"]],
};
const generic: [string, string][] = [["Playera algodón M", "Ropa"], ["Audífonos inalámbricos", "Electrónica"], ["Botella térmica 750ml", "Hogar"], ["Mochila urbana", "Accesorios"], ["Cargador USB-C 20W", "Electrónica"], ["Taza cerámica", "Hogar"], ["Gorra bordada", "Accesorios"], ["Cuaderno profesional", "Papelería"]];
const mfg: [string, string, Stage][] = [["Acero en lámina", "Metales", "materia"], ["Resina plástica kg", "Polímeros", "materia"], ["Tornillo M6", "Fijación", "componente"], ["Motor 12V", "Eléctricos", "componente"], ["Ensamble chasis", "Subensambles", "proceso"], ["Ventilador industrial", "Producto final", "terminado"], ["Extractor de aire", "Producto final", "terminado"]];

/** Deterministic pseudo-random so demo data looks the same every time. */
function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

export function buildDemo(profile: Profile): { products: Product[]; movements: Movement[] } {
  const r = rng(42);
  const branches = profile.branches > 1
    ? Array.from({ length: Math.min(profile.branches, 4) }, (_, i) => (i === 0 ? "Matriz" : `Sucursal ${i}`))
    : ["Almacén principal"];
  const items = catalog[profile.sector] ?? generic;
  const products: Product[] = [];
  let n = 1;
  const add = (name: string, category: string, branch: string, stage?: Stage) => {
    const min = 10 + Math.floor(r() * 30);
    const max = min * 4;
    const pick = r();
    const stock = pick < 0.15 ? 0 : pick < 0.35 ? Math.floor(min * r()) : pick < 0.5 ? max + Math.floor(r() * 40) : min + Math.floor(r() * (max - min));
    const cost = 20 + Math.floor(r() * 900);
    products.push({
      id: `p${n}`, sku: `SKU-${String(n).padStart(4, "0")}`, name, category, branch, stock, min, max, cost,
      price: Math.round(cost * 1.45), dailySales: Math.round((1 + r() * 6) * 10) / 10,
      leadTimeDays: 2 + Math.floor(r() * 8), online: profile.online && r() > 0.3,
      ...(stage ? { stage } : {}),
    });
    n++;
  };
  branches.forEach((b, bi) => items.forEach(([name, cat], i) => { if (bi === 0 || i % 2 === bi % 2) add(name, cat, b); }));
  if (profile.manufactures) mfg.forEach(([name, cat, st]) => add(name, cat, "Planta", st));

  const movements: Movement[] = [];
  const now = Date.now();
  for (let d = 13; d >= 0; d--) {
    for (let k = 0; k < 6; k++) {
      const p = products[Math.floor(r() * products.length)];
      if (!p) continue;
      const type = r() > 0.55 ? "entrada" : "salida";
      movements.push({
        id: `m${movements.length + 1}`, productId: p.id, type, qty: 1 + Math.floor(r() * (type === "entrada" ? 40 : 15)),
        date: new Date(now - d * 86400000 - Math.floor(r() * 36000000)).toISOString(),
        note: type === "entrada" ? "Compra a proveedor" : (() => {
          const reason = r();
          if (profile.online && reason > 0.66) return "Pedido en línea";
          return reason > 0.25 ? "Venta en mostrador" : "Salida por merma";
        })(),
      });
    }
  }
  return { products, movements: movements.reverse() };
}
