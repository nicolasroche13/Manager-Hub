import { ChevronDown, TrendingUp } from "lucide-react";
import { useState } from "react";
import { Badge, Due, Panel, PersonLink, Progress, RowActions } from "@/components/bits";
import { openForm } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/fields";
import { shortDate, today } from "@/lib/dates";
import { change, remove, useData } from "@/lib/store";
import type { Objective } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ObjectiveRow({ item }: { item: Objective }) {
  const { people } = useData();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const members = people.filter((p) => item.personIds.includes(p.id));

  return (
    <Panel className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg leading-snug font-semibold">{item.title}</h3>
          <p className="mt-1 max-w-[65ch] text-muted-foreground">{item.indicator}</p>
        </div>
        <RowActions name={item.title} onEdit={() => openForm("objectives", item)} onDelete={() => remove("objectives", item.id)} />
      </div>
      <div className="mt-4 flex items-center gap-4">
        <div className="flex-1"><Progress value={item.progress} label={item.title} /></div>
        <span className="text-xl font-semibold tabular-nums">{item.progress} %</span>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        {members.length ? members.map((p) => <PersonLink key={p.id} person={p} />) : <Badge tone="blue">Collectif</Badge>}
        <Due date={item.due} done={item.progress === 100} />
        <span className="ml-auto flex flex-wrap gap-1">
          {item.updates.length > 0 && <Button variant="ghost" size="sm" aria-expanded={open} onClick={() => setOpen(!open)}>Historique<ChevronDown className={cn("transition-transform", open && "rotate-180")} /></Button>}
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}><TrendingUp />Faire le point</Button>
        </span>
      </div>
      {open && (
        <ol className="mt-3 grid gap-1.5 border-t pt-3 text-sm">
          {[...item.updates].reverse().map((u, i) => <li key={i} className="flex gap-3"><span className="w-24 shrink-0 text-muted-foreground">{shortDate(u.date)}</span><span className="w-12 shrink-0 font-semibold tabular-nums">{u.progress} %</span>{u.text}</li>)}
        </ol>
      )}
      {editing && <UpdateDialog item={item} onClose={() => setEditing(false)} />}
    </Panel>
  );
}

function UpdateDialog({ item, onClose }: { item: Objective; onClose: () => void }) {
  const [progress, setProgress] = useState(item.progress);
  const [text, setText] = useState("");
  return (
    <Dialog open onClose={onClose} title="Faire le point" description={item.title}>
      <form onSubmit={(e) => {
        e.preventDefault();
        change((draft) => {
          const target = draft.objectives.find((o) => o.id === item.id)!;
          target.progress = progress;
          target.updates.push({ date: today(), progress, text: text.trim() });
        }, "Avancement enregistré");
        onClose();
      }}>
        <label htmlFor="progress" className="flex justify-between font-medium">Avancement<span className="tabular-nums">{progress} %</span></label>
        <input id="progress" type="range" min={0} max={100} step={5} value={progress} onChange={(e) => setProgress(Number(e.target.value))} className="h-11 w-full accent-primary" />
        <label htmlFor="comment" className="mb-1 block text-sm font-medium">Ce qui a changé</label>
        <Textarea id="comment" value={text} onChange={(e) => setText(e.target.value)} />
        <div className="mt-4 flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Annuler</Button><Button type="submit">Enregistrer</Button></div>
      </form>
    </Dialog>
  );
}
