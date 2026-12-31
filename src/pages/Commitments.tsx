import { Plus } from "lucide-react";
import { useState } from "react";
import { Empty, PageHeader, Panel } from "@/components/bits";
import { openForm } from "@/components/forms";
import { CommitmentRow } from "@/components/rows";
import { Button } from "@/components/ui/button";
import { Tabs } from "@/components/ui/tabs";
import { byDue, useData } from "@/lib/store";
import { COMMITMENT, type Commitment } from "@/lib/types";

type View = "all" | Commitment["kind"] | "done";

export function Commitments() {
  const { commitments } = useData();
  const [view, setView] = useState<View>("all");
  const pick = (v: View) => commitments.filter((c) => (v === "done" ? c.done : !c.done && (v === "all" || c.kind === v)));
  const list = pick(view).sort(byDue);
  const items = ([["all", "En cours"], ["request", COMMITMENT.request], ["promise", COMMITMENT.promise], ["decision", "Décisions"], ["done", "Clos"]] as [View, string][])
    .map(([value, label]) => ({ value, label, count: pick(value).length }));

  return (
    <>
      <PageHeader title="Engagements" lead="Ce que quelqu’un attend de toi, ou ce qui attend une décision. Chaque report ou relance garde une trace et fixe l’échéance suivante à sept jours.">
        <Button onClick={() => openForm("commitments", view === "all" || view === "done" ? {} : { kind: view })}><Plus />Nouvel engagement</Button>
      </PageHeader>
      <Tabs label="Types d’engagement" value={view} onChange={setView} items={items}>
        {list.length ? <Panel><ul className="divide-y">{list.map((c) => <CommitmentRow key={c.id} item={c} />)}</ul></Panel> : <Empty>Rien ici pour le moment.</Empty>}
      </Tabs>
    </>
  );
}
