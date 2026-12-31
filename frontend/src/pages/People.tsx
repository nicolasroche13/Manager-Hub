import { Plus } from "lucide-react";
import { Avatar, Badge, Empty, PageHeader } from "@/components/bits";
import { openForm } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { useData } from "@/lib/store";
import { plural } from "@/lib/utils";

export function People() {
  const { people, commitments, objectives } = useData();
  return (
    <>
      <PageHeader title="Collaborateurs" lead={plural(people.length, "personne") + " dans l’équipe."}>
        <Button onClick={() => openForm("people")}><Plus />Ajouter</Button>
      </PageHeader>
      {people.length ? (
        <ul className="grid gap-4 md:grid-cols-2">
          {people.map((p) => {
            const pending = commitments.filter((c) => c.personId === p.id && !c.done).length;
            const goals = objectives.filter((o) => o.personIds.includes(p.id)).length;
            return (
              <li key={p.id}>
                <a href={`#collaborateurs-${p.id}`} className="flex h-full gap-4 rounded-xl border bg-card p-4 hover:border-primary">
                  <Avatar person={p} size={56} />
                  <span className="flex-1">
                    <span className="block text-lg leading-snug font-semibold">{p.name}</span>
                    <span className="block text-muted-foreground">{p.role}</span>
                    <span className="mt-2 flex flex-wrap gap-1.5">{p.scope.map((s) => <Badge key={s} tone="blue">{s}</Badge>)}</span>
                    <span className="mt-2 flex flex-wrap gap-x-4 text-sm text-muted-foreground">
                      <span>{plural(goals, "objectif")}</span>
                      {pending > 0 && <span className="font-medium text-wait">{plural(pending, "engagement ouvert", "engagements ouverts")}</span>}
                    </span>
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      ) : <Empty>Aucun collaborateur. Commence par en ajouter un.</Empty>}
    </>
  );
}
