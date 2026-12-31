import { Plus } from "lucide-react";
import { useState } from "react";
import { Empty, PageHeader } from "@/components/bits";
import { openForm } from "@/components/forms";
import { ObjectiveRow } from "@/components/objectives";
import { Button } from "@/components/ui/button";
import { Tabs } from "@/components/ui/tabs";
import { byDue, useData } from "@/lib/store";

type View = "team" | "individual" | "reached";

export function Objectives() {
  const { objectives } = useData();
  const [view, setView] = useState<View>("team");
  const pick = (v: View) => objectives.filter((o) => (v === "reached" ? o.progress === 100 : o.progress < 100 && (v === "team") === !o.personIds.length));
  const list = pick(view).sort(byDue);
  return (
    <>
      <PageHeader title="Objectifs" lead="Peu d’objectifs, un indicateur clair pour chacun, un point de temps en temps.">
        <Button onClick={() => openForm("objectives")}><Plus />Nouvel objectif</Button>
      </PageHeader>
      <Tabs label="Types d’objectif" value={view} onChange={setView} items={([["team", "Collectifs"], ["individual", "Individuels"], ["reached", "Atteints"]] as [View, string][]).map(([value, label]) => ({ value, label, count: pick(value).length }))}>
        {list.length ? <div className="grid gap-4">{list.map((o) => <ObjectiveRow key={o.id} item={o} />)}</div> : <Empty>Aucun objectif ici.</Empty>}
      </Tabs>
    </>
  );
}
