import { Dialog } from "@/components/ui/dialog";
import { shortDate, today } from "@/lib/dates";
import { change, historyOf, levelOf, useData } from "@/lib/store";
import { LEVELS } from "@/lib/types";
import { cn, newId } from "@/lib/utils";

const FILL = ["bg-muted text-muted-foreground", "bg-(--level-1) text-(--level-ink-low)", "bg-(--level-2) text-(--level-ink-low)", "bg-(--level-3) text-(--level-ink-low)", "bg-(--level-4) text-(--level-ink-high)", "bg-(--level-5) text-(--level-ink-high)"];

export const LevelMark = ({ level, className }: { level: number; className?: string }) => (
  <span aria-hidden className={cn("grid size-8 shrink-0 place-items-center rounded-md font-semibold tabular-nums", FILL[level], className)}>{level || "–"}</span>
);

export const LevelLegend = () => (
  <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
    {LEVELS.slice(1).map((name, i) => <li key={name} className="flex items-center gap-2"><LevelMark level={i + 1} className="size-6 text-[13px]" />{name}</li>)}
  </ul>
);

/** Choix du niveau et historique. Chaque changement ajoute une évaluation datée. */
export function LevelDialog({ personId, skillId, onClose }: { personId: string; skillId: string; onClose: () => void }) {
  const data = useData();
  const person = data.people.find((p) => p.id === personId);
  const skill = data.skills.find((s) => s.id === skillId);
  if (!person || !skill) return null;
  const level = levelOf(data, personId, skillId);
  const history = historyOf(data, personId, skillId).reverse();

  const set = (next: number) =>
    change((draft) => {
      // Une seule évaluation par jour : une correction remplace la saisie du jour.
      draft.ratings = draft.ratings.filter((r) => !(r.personId === personId && r.skillId === skillId && r.date === today()));
      draft.ratings.push({ id: newId(), personId, skillId, level: next, date: today() });
    });

  return (
    <Dialog open onClose={onClose} title={skill.name} description={`Niveau de ${person.name}, estimé par toi.`}>
      <div role="radiogroup" aria-label="Niveau de maîtrise" className="grid gap-1.5">
        {LEVELS.slice(1).map((name, i) => (
          <button key={name} type="button" role="radio" aria-checked={level === i + 1} onClick={() => set(i + 1)} className={cn("flex h-12 items-center gap-3 rounded-lg border px-2 text-left hover:bg-muted", level === i + 1 && "border-primary ring-1 ring-primary")}>
            <LevelMark level={i + 1} />{name}
          </button>
        ))}
      </div>
      <h3 className="mt-5 mb-1 font-semibold">Évolution</h3>
      {history.length ? (
        <ol className="grid gap-1 text-sm">{history.map((r) => <li key={r.id} className="flex gap-3"><span className="w-28 text-muted-foreground">{shortDate(r.date)}</span>{r.level ? `${r.level}, ${LEVELS[r.level]}` : LEVELS[0]}</li>)}</ol>
      ) : <p className="text-sm text-muted-foreground">Aucune évaluation pour l’instant.</p>}
    </Dialog>
  );
}
