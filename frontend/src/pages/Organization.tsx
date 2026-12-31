import { Plus, TriangleAlert } from "lucide-react";
import { Avatar, Badge, Empty, PageHeader, RowActions, Section } from "@/components/bits";
import { openForm } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { change, isFragile, remove, useData } from "@/lib/store";
import { cn, plural, shortName } from "@/lib/utils";

const ROLE = { lead: ["R", "Référent", "bg-primary text-primary-foreground"], backup: ["S", "Suppléant", "bg-(--level-2) text-(--level-ink-low)"], other: ["•", "Peut intervenir", "bg-(--level-1) text-(--level-ink-low)"] } as const;

export function Organization() {
  const { people, areas } = useData();
  const fragile = areas.filter(isFragile);
  const average = people.length ? Math.round(people.reduce((n, p) => n + p.build, 0) / people.length) : 0;

  return (
    <>
      <PageHeader title="Organisation" lead="Qui porte quoi, et ce qui se passe si quelqu’un est absent.">
        <Button onClick={() => openForm("areas")}><Plus />Périmètre</Button>
      </PageHeader>

      {fragile.length > 0 && (
        <div className="mb-8 flex gap-3 rounded-xl bg-wait-soft p-4 text-wait">
          <TriangleAlert className="mt-0.5 size-5 shrink-0" />
          <p><strong>{plural(fragile.length, "périmètre dépend", "périmètres dépendent")} d’une seule personne ou de personne :</strong> {fragile.map((a) => a.name).join(", ")}.</p>
        </div>
      )}

      <Section title="Périmètres et polyvalence" className="mb-10">
        {areas.length ? (
          <>
            <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">{Object.values(ROLE).map(([mark, name, style]) => <li key={name} className="flex items-center gap-2"><span aria-hidden className={cn("grid size-6 place-items-center rounded-md text-[13px] font-semibold", style)}>{mark}</span>{name}</li>)}</ul>
            <div className="relative overflow-x-auto rounded-xl border bg-card">
              <table className="w-full min-w-[900px] border-separate border-spacing-0">
                <thead><tr>
                  <th scope="col" className="sticky left-0 z-10 w-[210px] border-b bg-card px-4 py-3 text-left text-sm font-medium">Périmètre</th>
                  {people.map((p) => <th key={p.id} scope="col" className="border-b px-1 py-3 text-[13px] font-medium"><a href={`#collaborateurs-${p.id}`} className="grid justify-items-center gap-1 hover:underline"><Avatar person={p} size={32} /><span className="whitespace-nowrap">{shortName(p, people)}</span></a></th>)}
                  <th className="border-b"><span className="sr-only">Actions</span></th>
                </tr></thead>
                <tbody>
                  {areas.map((a) => (
                    <tr key={a.id} className="[&>*]:border-b last:[&>*]:border-0">
                      <th scope="row" className="sticky left-0 z-10 bg-card px-4 py-2 text-left font-medium">{a.name}<span className="mt-0.5 flex flex-wrap gap-1.5 text-sm font-normal text-muted-foreground">{a.kind === "build" ? "Build" : "Run"}{isFragile(a) && <Badge tone="wait">Fragile</Badge>}</span></th>
                      {people.map((p) => {
                        const role = a.leadId === p.id ? "lead" : a.backupId === p.id ? "backup" : a.otherIds.includes(p.id) ? "other" : null;
                        return <td key={p.id} className="px-1 text-center">{role && <span role="img" aria-label={ROLE[role][1]} className={cn("mx-auto grid size-9 place-items-center rounded-md font-semibold", ROLE[role][2])}>{ROLE[role][0]}</span>}</td>;
                      })}
                      <td className="pr-2"><RowActions name={a.name} onEdit={() => openForm("areas", a)} onDelete={() => remove("areas", a.id)} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : <Empty>Décris les périmètres de ton équipe pour repérer les dépendances.</Empty>}
      </Section>

      {people.length > 0 && (
        <Section title="Répartition Build et Run" action={<span className="text-sm text-muted-foreground">Équipe : {average} % Build, {100 - average} % Run</span>}>
          <ul className="grid gap-x-10 gap-y-1 md:grid-cols-2">
            {people.map((p) => (
              <li key={p.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4">
                <label htmlFor={`build-${p.id}`} className="pt-2">{p.name}</label>
                <span className="pt-2 text-sm text-muted-foreground tabular-nums">Build {p.build} %, Run {100 - p.build} %</span>
                <input id={`build-${p.id}`} type="range" min={0} max={100} step={5} value={p.build} aria-valuetext={`${p.build} % de Build`} onChange={(e) => { const build = Number(e.target.value); change((d) => { d.people.find((x) => x.id === p.id)!.build = build; }); }} className="col-span-2 h-9 w-full accent-primary" />
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}
