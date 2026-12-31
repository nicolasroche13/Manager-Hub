import { Copy, Download, LogOut } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Filter, PageHeader, Section } from "@/components/bits";
import { ApiTokens } from "@/components/api-tokens";
import { Confirm } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/fields";
import { today } from "@/lib/dates";
import { downloadJson } from "@/lib/download";
import { change, clearAll, DEMO, getData, importJson, reset, useData } from "@/lib/store";
import { logout, useSync } from "@/lib/sync";

const THEMES = [["system", "Automatique"], ["light", "Clair"], ["dark", "Sombre"]] as const;

export function SettingsPage() {
  const { settings, people } = useData();
  const { saving } = useSync();
  const file = useRef<HTMLInputElement>(null);
  const [confirm, setConfirm] = useState<"reset" | "clear" | null>(null);
  const json = () => JSON.stringify(getData(), null, 2);

  const copy = () => navigator.clipboard.writeText(json()).then(() => toast("Données copiées"), () => toast.error("Copie refusée par le navigateur."));

  return (
    <>
      <PageHeader title="Réglages" />
      <div className="grid max-w-[720px] gap-10">
        <Section title="Apparence">
          <div className="flex flex-wrap gap-2">{THEMES.map(([value, label]) => <Filter key={value} active={settings.theme === value} onClick={() => change((d) => { d.settings.theme = value; })}>{label}</Filter>)}</div>
        </Section>
        <Section title="Budget formation">
          <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 accent-primary" checked={settings.budget} onChange={(e) => { const on = e.target.checked; change((d) => { d.settings.budget = on; }); }} />Suivre le coût des formations</label>
          {settings.budget && <label className="mt-2 block text-sm font-medium">Budget annuel (€)<Input type="number" min={0} className="mt-1 max-w-48" value={settings.budgetTotal} onChange={(e) => { const n = Math.max(0, Number(e.target.value) || 0); change((d) => { d.settings.budgetTotal = n; }); }} /></label>}
        </Section>
        <Section title="Mes données">
          <p className="mb-3 text-muted-foreground">{DEMO ? "Cette démo garde tout dans ce navigateur, sans mot de passe. N’y saisis pas d’informations réelles sur ton équipe." : "Un export contient tout, en clair : range-le comme un document confidentiel. Importer un export remplace les données actuelles."}</p>
          <div className="flex flex-wrap gap-2">
            {!DEMO && <Button variant="outline" onClick={() => downloadJson(`manager-hub-${today()}`, getData())}><Download />Exporter</Button>}
            <Button variant="outline" onClick={copy}><Copy />Copier l’export</Button>
            <Button variant="outline" onClick={() => file.current?.click()}>Importer un export</Button>
            <input ref={file} type="file" accept=".json,application/json" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) importJson(await f.text()); }} />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {(DEMO || !people.length) && <Button variant="outline" onClick={() => setConfirm("reset")}>{DEMO ? "Restaurer" : "Charger"} les données fictives</Button>}
            <Button variant="destructive" onClick={() => setConfirm("clear")}>Tout effacer</Button>
          </div>
        </Section>
      </div>
      {!DEMO && <ApiTokens />}
      {!DEMO && <Button variant="outline" className="mt-10" disabled={saving} onClick={logout}><LogOut />Se déconnecter</Button>}
      {confirm === "reset" && <Confirm title="Utiliser les données fictives ?" description="Les données actuelles seront remplacées." action="Remplacer" onConfirm={reset} onClose={() => setConfirm(null)} />}
      {confirm === "clear" && <Confirm title="Tout effacer ?" description="Toutes les fiches, notes et tâches seront supprimées. Les sauvegardes déjà faites les contiennent encore." action="Tout effacer" onConfirm={clearAll} onClose={() => setConfirm(null)} />}
    </>
  );
}
