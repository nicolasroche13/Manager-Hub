import { ArrowUp, Plus } from "lucide-react";
import { Fragment, useState } from "react";
import { Avatar, Badge, Empty, Filter, PageHeader } from "@/components/bits";
import { openForm } from "@/components/forms";
import { LevelDialog, LevelLegend, LevelMark } from "@/components/levels";
import { Button } from "@/components/ui/button";
import { Menu } from "@/components/ui/menu";
import { daysUntil } from "@/lib/dates";
import { coverage, historyOf, levelOf, remove, useData } from "@/lib/store";
import { LEVELS } from "@/lib/types";
import { plural, shortName } from "@/lib/utils";

export function Skills() {
  const data = useData();
  const [weak, setWeak] = useState(false);
  const [cell, setCell] = useState<{ personId: string; skillId: string } | null>(null);
  const isWeak = (id: string, needed: number) => coverage(data, id) < needed;
  const weakCount = data.skills.filter((s) => isWeak(s.id, s.needed)).length;
  const shown = data.skills.filter((s) => !weak || isWeak(s.id, s.needed));
  const groups = [...new Set(shown.map((s) => s.group))];

  return (
    <>
      <PageHeader title="Compétences" lead={weakCount ? `${plural(weakCount, "compétence")} à renforcer : pas assez de personnes autonomes (niveau 3 ou plus).` : "Chaque compétence a assez de personnes autonomes."}>
        <Button onClick={() => openForm("skills")}><Plus />Compétence</Button>
      </PageHeader>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <LevelLegend />
        <div className="flex gap-2"><Filter active={!weak} onClick={() => setWeak(false)}>Toutes</Filter><Filter active={weak} onClick={() => setWeak(true)}>À renforcer</Filter></div>
      </div>

      {shown.length ? (
        <div className="relative overflow-x-auto rounded-xl border bg-card">
          <table className="w-full min-w-[860px] border-separate border-spacing-0">
            <thead>
              <tr>
                <th scope="col" className="sticky left-0 z-10 w-[190px] border-b bg-card px-4 py-3 text-left text-sm font-medium">Compétence</th>
                {data.people.map((p) => (
                  <th key={p.id} scope="col" className="w-[68px] border-b px-1 py-3 text-center text-[13px] font-medium">
                    <a href={`#collaborateurs-${p.id}`} className="grid justify-items-center gap-1 hover:underline"><Avatar person={p} size={32} /><span className="whitespace-nowrap">{shortName(p, data.people)}</span></a>
                  </th>
                ))}
                <th scope="col" className="border-b px-4 py-3 text-left text-sm font-medium">Autonomes</th>
                <th scope="col" className="border-b px-4 py-3 text-left text-sm font-medium">Référents</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((group) => (
                <Fragment key={group}>
                  <tr><th scope="colgroup" colSpan={data.people.length + 3} className="bg-muted px-4 py-1.5 text-left text-sm font-medium text-muted-foreground"><span className="sticky left-4">{group}</span></th></tr>
                  {shown.filter((s) => s.group === group).map((s) => {
                    const count = coverage(data, s.id);
                    const experts = data.people.filter((p) => levelOf(data, p.id, s.id) >= 4);
                    return (
                      <tr key={s.id}>
                        <th scope="row" className="sticky left-0 z-10 bg-card px-4 text-left font-medium">
                          <Menu trigger={<button type="button" className="min-h-11 text-left underline-offset-4 hover:underline">{s.name}</button>} items={[
                            { label: "Modifier", onSelect: () => openForm("skills", s) },
                            { label: "Supprimer", danger: true, onSelect: () => remove("skills", s.id) },
                          ]} />
                        </th>
                        {data.people.map((p) => {
                          const history = historyOf(data, p.id, s.id);
                          const level = history.at(-1)?.level ?? 0;
                          const previous = history.at(-2)?.level;
                          const up = previous !== undefined && level > previous && daysUntil(history.at(-1)!.date) >= -90;
                          return (
                            <td key={p.id} className="p-0.5">
                              <button type="button" aria-label={`${p.name}, ${s.name} : ${LEVELS[level]}${up ? ", en progression" : ""}`} onClick={() => setCell({ personId: p.id, skillId: s.id })} className="relative block w-full rounded-md">
                                <LevelMark level={level} className="h-11 w-full" />
                                {up && <ArrowUp aria-hidden className={`absolute top-1 right-1 size-3.5 ${level >= 4 ? "text-(--level-ink-high)" : "text-(--level-ink-low)"}`} strokeWidth={3} />}
                              </button>
                            </td>
                          );
                        })}
                        <td className="px-4 whitespace-nowrap">{count < s.needed ? <Badge tone="wait">{count} sur {s.needed} souhaités</Badge> : <span className="text-muted-foreground">{count}</span>}</td>
                        <td className="px-4 text-sm">{experts.length ? experts.map((p) => shortName(p, data.people)).join(", ") : <span className="text-muted-foreground">Aucun</span>}</td>
                      </tr>
                    );
                  })}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      ) : <Empty>{weak ? "Rien à renforcer." : "Ajoute les compétences utiles à ton équipe."}</Empty>}
      <p className="mt-3 max-w-[70ch] text-sm text-muted-foreground">Clique sur une case pour changer un niveau ou voir son évolution. La flèche signale une progression de moins de trois mois. Aucune moyenne ni classement par personne n’est calculé.</p>
      {cell && <LevelDialog {...cell} onClose={() => setCell(null)} />}
    </>
  );
}
