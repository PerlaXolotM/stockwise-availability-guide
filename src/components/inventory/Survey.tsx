import { useState } from "react";
import { Boxes, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Profile } from "@/lib/inventory";

const sectors = ["Tienda minorista", "Comercio electrónico", "Manufactura", "Distribución", "Restaurante", "Farmacia", "Otro"];

function Choice({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={`rounded-lg border px-4 py-3 text-left text-sm font-medium transition-colors ${active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary/50"}`}>
      {children}
    </button>
  );
}

export function Survey({ onDone, initial, onCancel }: { onDone: (p: Profile, demo: boolean) => Promise<void>; initial: Profile | null; onCancel?: (() => void) | undefined }) {
  const [p, setP] = useState<Profile>(initial ?? { company: "", sector: "", size: "pequeña", branches: 1, online: false, manufactures: false });
  const [demo, setDemo] = useState(!initial);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setP((x) => ({ ...x, [k]: v }));
  const ready = p.company.trim() && p.sector;

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-10 lg:grid-cols-[1fr_1.3fr] lg:py-20">
        <div>
          <div className="flex items-center gap-2 text-primary"><Boxes className="size-7" /><span className="font-display text-xl font-bold">Stockwise</span></div>
          <h1 className="mt-8 font-display text-4xl font-bold leading-tight text-foreground md:text-5xl">Tu inventario, siempre en el punto justo.</h1>
          <p className="mt-4 text-lg text-muted-foreground">Registra entradas y salidas, detecta desabasto y sobrestock, y planea tus compras con anticipación. Responde 5 preguntas y armamos el panel para tu tipo de negocio.</p>
          <ul className="mt-8 space-y-3 text-sm text-foreground">
            <li>● Inventario general: existencias, mínimos, entradas y salidas</li>
            <li>● Tiendas y comercio electrónico: sucursales, pedidos y disponibilidad en línea</li>
            <li>● Manufactura: materias primas, componentes, en proceso y terminados</li>
          </ul>
        </div>
        <form className="space-y-7 rounded-2xl border border-border bg-card p-6 shadow-elegant md:p-8"
          onSubmit={async (e) => { e.preventDefault(); if (!ready) return; setBusy(true); try { await onDone(p, demo); } finally { setBusy(false); } }}>
          <div className="space-y-2">
            <Label htmlFor="company">1. Nombre de tu empresa</Label>
            <Input id="company" value={p.company} onChange={(e) => set("company", e.target.value)} placeholder="Ej. Comercial del Norte" />
          </div>
          <fieldset className="space-y-2"><legend className="text-sm font-medium">2. ¿A qué se dedica?</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{sectors.map((s) => <Choice key={s} active={p.sector === s} onClick={() => { set("sector", s); if (s === "Manufactura") set("manufactures", true); if (s === "Comercio electrónico") set("online", true); }}>{s}</Choice>)}</div>
          </fieldset>
          <fieldset className="space-y-2"><legend className="text-sm font-medium">3. Tamaño de la empresa</legend>
            <div className="grid grid-cols-3 gap-2">{(["pequeña", "mediana", "grande"] as const).map((s) => <Choice key={s} active={p.size === s} onClick={() => set("size", s)}><span className="capitalize">{s}</span></Choice>)}</div>
          </fieldset>
          <fieldset className="space-y-2"><legend className="text-sm font-medium">4. ¿Cuántas sucursales o almacenes tienes?</legend>
            <div className="grid grid-cols-4 gap-2">{[1, 2, 3, 4].map((n) => <Choice key={n} active={p.branches === n} onClick={() => set("branches", n)}>{n === 4 ? "4 o más" : n}</Choice>)}</div>
          </fieldset>
          <fieldset className="space-y-2"><legend className="text-sm font-medium">5. ¿Qué más aplica a tu negocio?</legend>
            <div className="grid grid-cols-2 gap-2">
              <Choice active={p.online} onClick={() => set("online", !p.online)}>Vendo en línea</Choice>
              <Choice active={p.manufactures} onClick={() => set("manufactures", !p.manufactures)}>Fabrico mis productos</Choice>
            </div>
          </fieldset>
          {!initial && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} className="size-4 accent-primary" /> Empezar con productos de ejemplo (puedes borrarlos después)</label>}
          <Button type="submit" size="lg" className="w-full" disabled={!ready || busy}>{initial ? "Guardar cambios" : "Crear mi panel"} <ArrowRight /></Button>
          {onCancel && <Button type="button" variant="ghost" className="w-full" onClick={onCancel}>Cancelar</Button>}
        </form>
      </div>
    </div>
  );
}
