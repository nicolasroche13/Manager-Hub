import { ListChecks, NotebookPen } from "lucide-react";
import { Avatar, Due, Empty, PageHeader, Panel, Progress, Section } from "@/components/bits";
import { openForm } from "@/components/forms";
import { QuickTaskInput } from "@/components/quick-task";
import { CommitmentRow, TaskRow } from "@/components/rows";
import { Button } from "@/components/ui/button";
import { addDays, daysUntil, longDate, relativeDate, shortDate, today } from "@/lib/dates";
import { leaveOn } from "@/lib/leave";
import { byDue, isToSee, lastExchange, useData } from "@/lib/store";
import { cn, plural } from "@/lib/utils";

const More = ({ to, children }: { to: string; children: string }) => (
  <a href={`#${to}`} className="text-sm font-medium text-primary underline-offset-4 hover:underline">{children}</a>
);

export function Dashboard() {
  const data = useData();
  const now = today();
  const rank = { high: 0, normal: 1, low: 2 };
  const active = data.tasks.filter((t) => t.status === "todo" && t.due);
  const focus = active.filter((t) => t.due <= now).sort((a, b) => rank[a.priority] - rank[b.priority] || byDue(a, b));
  const next = active.filter((t) => t.due > now && t.due <= addDays(now, 14)).sort(byDue).slice(0, 5);
  const open = data.commitments.filter((c) => !c.done);
  const chase = open.filter((c) => c.due && c.due <= addDays(now, 1)).sort(byDue);
  const date = longDate(now);
  const { lastReview } = data.settings;
  const reviewDue = !lastReview || daysUntil(lastReview) <= -6;

  const summary = [
    focus.length ? `${plural(focus.length, "tâche")} à faire` : "Aucune tâche urgente",
    chase.length ? plural(chase.length, "engagement") + " à traiter" : "aucun engagement urgent",
  ].join(", ");

  return (
    <>
      <PageHeader title={date[0].toUpperCase() + date.slice(1)} lead={`${summary}.`}>
        {reviewDue && <Button asChild variant="outline"><a href="#revue"><ListChecks />Revue de la semaine</a></Button>}
        <Button variant="outline" onClick={() => openForm("notes")}><NotebookPen />Noter</Button>
      </PageHeader>

      <div className="grid gap-x-8 gap-y-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="grid content-start gap-8">
          <Section title="Priorités du jour" action={<More to="taches">Toutes les tâches</More>}>
            <QuickTaskInput due={now} />
            {focus.length ? <Panel><ul className="divide-y">{focus.map((t) => <TaskRow key={t.id} task={t} />)}</ul></Panel> : <Empty>Tout est à jour. Rien n’est attendu aujourd’hui.</Empty>}
          </Section>
          <Section title="Engagements à traiter" action={<More to="engagements">Tous les engagements</More>}>
            {chase.length ? <Panel><ul className="divide-y">{chase.map((c) => <CommitmentRow key={c.id} item={c} />)}</ul></Panel> : <Empty>Personne n’attend de réponse de ta part.</Empty>}
          </Section>
        </div>

        <div className="grid content-start gap-8">
          <Section title="Dans les deux semaines">
            {next.length ? (
              <ul className="divide-y rounded-xl bg-muted px-4 py-1">
                {next.map((t) => (
                  <li key={t.id}>
                    <button type="button" onClick={() => openForm("tasks", t)} className="flex min-h-11 w-full items-center justify-between gap-4 py-2 text-left">
                      <span className="underline-offset-4 hover:underline">{t.title}</span><Due date={t.due} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : <Empty>Aucune échéance proche.</Empty>}
          </Section>
          <Section title="Objectifs" action={<More to="objectifs">Détail</More>}>
            <ul className="grid gap-4">
              {[...data.objectives].filter((o) => o.progress < 100).sort(byDue).slice(0, 4).map((o) => (
                <li key={o.id}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-4"><span>{o.title}</span><span className="font-semibold tabular-nums">{o.progress} %</span></div>
                  <Progress value={o.progress} label={o.title} />
                </li>
              ))}
            </ul>
          </Section>
        </div>
      </div>

      <Section title="Équipe" className="mt-8" action={<More to="collaborateurs">Toutes les fiches</More>}>
        {data.people.length ? (
          <ul className="grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-2 xl:grid-cols-4">
            {data.people.map((p) => {
              const last = lastExchange(data, p.id);
              const toSee = isToSee(data, p);
              const away = leaveOn(data, p.id, now);
              const pending = open.filter((c) => c.personId === p.id).length;
              return (
                <li key={p.id} className="bg-card">
                  <a href={`#collaborateurs-${p.id}`} className="flex h-full items-center gap-3 p-4 -outline-offset-2 hover:bg-muted">
                    <Avatar person={p} size={40} />
                    <span>
                      <span className="block truncate font-medium">{p.name}</span>
                      <span className={cn("block text-sm", toSee ? "font-medium text-wait" : "text-muted-foreground")}>{last ? `Échange : ${relativeDate(last).toLowerCase()}` : "Aucun échange noté"}</span>
                      {away && <span className="block text-sm font-medium text-primary">Absence jusqu’au {shortDate(away.endOn)}</span>}
                      {p.topics.length > 0 && <span className="block text-sm text-muted-foreground">{plural(p.topics.length, "sujet")} à aborder</span>}
                      {pending > 0 && <span className="block text-sm text-muted-foreground">{plural(pending, "engagement ouvert", "engagements ouverts")}</span>}
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        ) : <Empty>Ajoute tes collaborateurs pour suivre les échanges ici.</Empty>}
      </Section>
    </>
  );
}
