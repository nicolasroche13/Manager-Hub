import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { Avatar, Badge, Due, Empty, PageHeader, Panel, Progress, Section } from "@/components/bits";
import { openForm } from "@/components/forms";
import { CommitmentRow } from "@/components/rows";
import { Button } from "@/components/ui/button";
import { addDays, daysUntil, nextMonday, relativeDate, today } from "@/lib/dates";
import { formatDays, restToPlan } from "@/lib/leave";
import { byDue, change, isToSee, lastExchange, save, toggleTask, useData } from "@/lib/store";
import type { Task } from "@/lib/types";
import { shortName } from "@/lib/utils";

/** Une tâche à trier : la faire, la replanifier ou la modifier. */
function SortRow({ task }: { task: Task }) {
  const move = (due: string, label: string) => save("tasks", { ...task, due }, `Replanifiée : ${label}`);
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
      <div className="flex-[1_1_260px]">
        <button type="button" onClick={() => openForm("tasks", task)} className="text-left font-medium underline-offset-4 hover:underline">{task.title}</button>
        <div className="mt-0.5 flex flex-wrap items-center gap-3 text-sm text-muted-foreground"><Due date={task.due} />{task.status === "waiting" && <Badge tone="wait">En attente</Badge>}<span>{task.category}</span></div>
      </div>
      <div className="flex flex-wrap gap-1">
        <Button variant="outline" size="sm" aria-label={`Fait : ${task.title}`} onClick={() => toggleTask(task)}><Check />Fait</Button>
        <Button variant="outline" size="sm" aria-label={`Demain : ${task.title}`} onClick={() => move(addDays(today(), 1), "demain")}>Demain</Button>
        <Button variant="outline" size="sm" aria-label={`Lundi : ${task.title}`} onClick={() => move(nextMonday(), "lundi")}>Lundi</Button>
        <Button variant="outline" size="sm" aria-label={`Sans date : ${task.title}`} onClick={() => move("", "sans date")}>Sans date</Button>
      </div>
    </li>
  );
}

const List = ({ children }: { children: ReactNode }) => <Panel><ul className="divide-y">{children}</ul></Panel>;

export function Review() {
  const data = useData();
  const now = today();
  const { lastReview } = data.settings;
  const late = data.tasks.filter((t) => t.status === "todo" && t.due && t.due < now).sort(byDue);
  const waiting = data.tasks.filter((t) => t.status === "waiting").sort(byDue);
  const commitments = data.commitments.filter((c) => !c.done && (!c.due || c.due <= addDays(now, 7))).sort(byDue);
  const people = data.people.filter((p) => isToSee(data, p));
  const stale = data.objectives.filter((o) => o.progress < 100 && !o.updates.some((u) => daysUntil(u.date) > -30));
  const week = data.tasks.filter((t) => t.status === "todo" && t.due >= now && t.due <= addDays(now, 7)).sort(byDue);
  const rest = restToPlan(data, now);
  const clear = !rest.length && !late.length && !waiting.length && !commitments.length && !people.length && !stale.length;

  return (
    <>
      <PageHeader title="Revue de la semaine" lead={lastReview ? `Dernière revue : ${relativeDate(lastReview).toLowerCase()}.` : "Cinq minutes pour trier ce qui traîne et préparer la suite."}>
        <Button disabled={lastReview === now} onClick={() => change((d) => { d.settings.lastReview = today(); }, "Revue terminée")}><Check />{lastReview === now ? "Revue faite" : "Terminer la revue"}</Button>
      </PageHeader>
      <div className="grid gap-8">
        {clear && <Empty>Rien ne traîne. Il ne reste qu’à regarder la semaine à venir.</Empty>}
        {late.length > 0 && <Section title="Tâches en retard"><List>{late.map((t) => <SortRow key={t.id} task={t} />)}</List></Section>}
        {waiting.length > 0 && <Section title="Tâches en attente"><List>{waiting.map((t) => <SortRow key={t.id} task={t} />)}</List></Section>}
        {commitments.length > 0 && <Section title="Engagements à traiter"><List>{commitments.map((c) => <CommitmentRow key={c.id} item={c} />)}</List></Section>}
        {people.length > 0 && (
          <Section title="Personnes à revoir">
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {people.map((p) => {
                const last = lastExchange(data, p.id);
                return (
                  <li key={p.id}>
                    <a href={`#collaborateurs-${p.id}`} className="flex h-full items-center gap-3 rounded-xl border bg-card p-3 hover:border-primary">
                      <Avatar person={p} />
                      <span><span className="block font-medium">{p.name}</span><span className="block text-sm text-muted-foreground">{last ? relativeDate(last) : "Aucun échange noté"}</span></span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </Section>
        )}
        {rest.length > 0 && (
          <Section title="Repos à poser d’ici la fin du mois" action={<a href="#conges" className="text-sm font-medium text-primary underline-offset-4 hover:underline">Voir les congés</a>}>
            <p>{rest.map(({ person, missing }) => `${shortName(person, data.people)} (${formatDays(missing)})`).join(", ")}</p>
          </Section>
        )}
        {stale.length > 0 && (
          <Section title="Objectifs sans nouvelles depuis un mois" action={<a href="#objectifs" className="text-sm font-medium text-primary underline-offset-4 hover:underline">Faire le point</a>}>
            <ul className="grid gap-4 md:grid-cols-2">
              {stale.map((o) => <li key={o.id}><div className="mb-1.5 flex items-baseline justify-between gap-4"><span>{o.title}</span><span className="font-semibold whitespace-nowrap tabular-nums">{o.progress} %</span></div><Progress value={o.progress} label={o.title} /></li>)}
            </ul>
          </Section>
        )}
        <Section title="Les sept prochains jours">
          {week.length ? <List>{week.map((t) => <SortRow key={t.id} task={t} />)}</List> : <Empty>Aucune tâche prévue.</Empty>}
        </Section>
      </div>
    </>
  );
}
