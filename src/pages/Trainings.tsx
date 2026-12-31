import { Plus } from "lucide-react";
import { useState } from "react";
import { Avatar, Empty, PageHeader, Panel, Progress } from "@/components/bits";
import { openForm, toggleStep } from "@/components/forms";
import { euros, TrainingRow } from "@/components/trainings";
import { Button } from "@/components/ui/button";
import { Tabs } from "@/components/ui/tabs";
import { useData } from "@/lib/store";
import type { Training } from "@/lib/types";

type View = "courses" | "certifications" | "plans";
const COLUMNS: [Training["status"], string][] = [["wished", "Souhaitées"], ["planned", "Planifiées"], ["done", "Réalisées"]];

export function Trainings() {
  const { trainings, people, settings } = useData();
  const [view, setView] = useState<View>("courses");
  const courses = trainings.filter((t) => t.kind === "course");
  const certifications = trainings.filter((t) => t.kind === "certification").sort((a, b) => (a.expires || "9999").localeCompare(b.expires || "9999"));
  const sum = (...states: Training["status"][]) => trainings.filter((t) => states.includes(t.status)).reduce((n, t) => n + t.cost, 0);
  const engaged = sum("planned", "done");

  return (
    <>
      <PageHeader title="Formations" lead="Souhaits, certifications et plans de développement de l’équipe.">
        <Button disabled={!people.length} onClick={() => openForm("trainings", view === "certifications" ? { kind: "certification" } : {})}><Plus />Ajouter</Button>
      </PageHeader>
      {settings.budget && (
        <div className="mb-6 rounded-xl bg-muted p-4">
          <p className="mb-2 flex flex-wrap justify-between gap-2"><span>Budget engagé : <strong>{euros(engaged)}</strong> sur {euros(settings.budgetTotal)}</span><span className="text-muted-foreground">{euros(sum("wished"))} de souhaits non planifiés</span></p>
          <Progress label="Budget engagé" value={settings.budgetTotal ? Math.min(100, Math.round((engaged / settings.budgetTotal) * 100)) : 0} />
        </div>
      )}
      <Tabs label="Rubriques de formation" value={view} onChange={setView} items={[{ value: "courses", label: "Formations", count: courses.length }, { value: "certifications", label: "Certifications", count: certifications.length }, { value: "plans", label: "Plans de développement" }]}>
        {view === "courses" && (
          <div className="grid gap-6 lg:grid-cols-3">
            {COLUMNS.map(([status, title]) => {
              const list = courses.filter((t) => t.status === status);
              return <section key={status}><h2 className="mb-2 text-lg font-semibold">{title}</h2>{list.length ? <Panel><ul className="divide-y">{list.map((t) => <TrainingRow key={t.id} item={t} hideStatus />)}</ul></Panel> : <Empty>Aucune.</Empty>}</section>;
            })}
          </div>
        )}
        {view === "certifications" && (certifications.length ? <Panel><ul className="divide-y">{certifications.map((t) => <TrainingRow key={t.id} item={t} />)}</ul></Panel> : <Empty>Aucune certification.</Empty>)}
        {view === "plans" && (
          <ul className="grid gap-4 md:grid-cols-2">
            {people.map((p) => (
              <li key={p.id} className="rounded-xl border bg-card p-4">
                <a href={`#collaborateurs-${p.id}`} className="flex items-center gap-3 font-semibold hover:underline"><Avatar person={p} />{p.name}</a>
                {p.aspirations && <p className="mt-2 text-muted-foreground">{p.aspirations}</p>}
                <div className="mt-2">
                  {p.plan.map((s) => <label key={s.id} className="flex min-h-10 items-center gap-3"><input type="checkbox" className="size-[18px] accent-primary" checked={s.done} onChange={() => toggleStep("people", p.id, s.id)} /><span className={s.done ? "text-muted-foreground line-through" : ""}>{s.text}</span></label>)}
                  {!p.plan.length && <Button variant="outline" size="sm" onClick={() => openForm("people", p)}><Plus />Définir un plan</Button>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Tabs>
    </>
  );
}
