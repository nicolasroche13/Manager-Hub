import { Copy, Download } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Filter, PageHeader, Section } from "@/components/bits";
import { Confirm } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/fields";
import { today } from "@/lib/dates";
import { change, clearAll, getData, importJson, reset, useData } from "@/lib/store";

const THEMES = [["system", "Automatique"], ["light", "Clair"], ["dark", "Sombre"]] as const;

/** Les téléchargements sont bloqués dans la démo en ligne : seule la copie y est proposée. */
const canDownload = import.meta.env.MODE !== "single";

export function SettingsPage() {
  const { settings } = useData();
  const file = useRef<HTMLInputElement>(null);
  const [confirm, setConfirm] = useState<"reset" | "clear" | null>(null);
  const json = () => JSON.stringify(getData(), null, 2);

  function download() {
    const url = URL.createObjectURL(new Blob([json()], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `manager-hub-${today()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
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
          <p className="mb-3 text-muted-foreground">Cette maquette garde tout dans ce navigateur, sans chiffrement ni mot de passe. N’y saisis pas d’informations réelles sur ton équipe.</p>
          <div className="flex flex-wrap gap-2">
            {canDownload && <Button variant="outline" onClick={download}><Download />Exporter</Button>}
            <Button variant="outline" onClick={copy}><Copy />Copier l’export</Button>
            <Button variant="outline" onClick={() => file.current?.click()}>Importer un export</Button>
            <input ref={file} type="file" accept=".json,application/json" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) importJson(await f.text()); }} />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setConfirm("reset")}>Restaurer les données fictives</Button>
            <Button variant="destructive" onClick={() => setConfirm("clear")}>Tout effacer</Button>
          </div>
        </Section>
      </div>
      {confirm === "reset" && <Confirm title="Restaurer les données fictives ?" description="Tes modifications dans la maquette seront remplacées." action="Restaurer" onConfirm={reset} onClose={() => setConfirm(null)} />}
      {confirm === "clear" && <Confirm title="Tout effacer ?" description="Toutes les fiches, notes et tâches seront supprimées de ce navigateur." action="Tout effacer" onConfirm={clearAll} onClose={() => setConfirm(null)} />}
    </>
  );
}
