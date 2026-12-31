import { Command } from "cmdk";
import { Search as Icon } from "lucide-react";
import { useState } from "react";
import { Dialog as Primitive } from "radix-ui";
import { openForm } from "@/components/forms";
import { go } from "@/lib/router";
import { useData } from "@/lib/store";
import { fold } from "@/lib/utils";

/** Recherche globale : tous les mots saisis doivent être présents, sans tenir compte des accents. */
export function Search({ open, onClose }: { open: boolean; onClose: () => void }) {
  const data = useData();
  const [query, setQuery] = useState("");
  const words = fold(query).split(/\s+/).filter(Boolean);
  const name = (id: string) => data.people.find((p) => p.id === id)?.name ?? "";

  type Hit = { id: string; label: string; detail: string; run: () => void };
  const groups: [string, Hit[]][] = [
    ["Collaborateurs", data.people.map((p) => ({ id: p.id, label: p.name, detail: [p.role, ...p.scope, ...p.topics.map((t) => t.text)].filter(Boolean).join(", "), run: () => go("collaborateurs", p.id) }))],
    ["Tâches", data.tasks.map((t) => ({ id: t.id, label: t.title, detail: [t.category, ...t.tags.map((x) => `@${x}`), name(t.personId), t.notes].filter(Boolean).join(", "), run: () => openForm("tasks", t) }))],
    ["Engagements", data.commitments.map((c) => ({ id: c.id, label: c.title, detail: name(c.personId) || c.contact, run: () => openForm("commitments", c) }))],
    ["Notes", data.notes.map((n) => ({ id: n.id, label: n.text, detail: [n.category, name(n.personId)].filter(Boolean).join(", "), run: () => openForm("notes", n) }))],
    ["Objectifs", data.objectives.map((o) => ({ id: o.id, label: o.title, detail: o.indicator, run: () => go("objectifs") }))],
    ["Compétences", data.skills.map((s) => ({ id: s.id, label: s.name, detail: s.group, run: () => go("competences") }))],
    ["Formations", data.trainings.map((t) => ({ id: t.id, label: t.title, detail: name(t.personId), run: () => go("formations") }))],
    ["Périmètres", data.areas.map((a) => ({ id: a.id, label: a.name, detail: name(a.leadId), run: () => go("organisation") }))],
  ];
  const results = groups
    .map(([title, hits]) => [title, words.length ? hits.filter((h) => words.every((w) => fold(`${h.label} ${h.detail}`).includes(w))).slice(0, 5) : title === "Collaborateurs" ? hits : []] as const)
    .filter(([, hits]) => hits.length);

  const close = () => { onClose(); setQuery(""); };

  return (
    <Primitive.Root open={open} onOpenChange={(next) => !next && close()}>
      <Primitive.Portal>
        <Primitive.Overlay className="fixed inset-0 z-40 bg-[#070a1a]/55" />
        <Primitive.Content aria-describedby={undefined} className="fixed inset-x-3 top-3 z-50 mx-auto max-w-[620px] overflow-hidden rounded-2xl bg-card shadow-2xl sm:top-[12vh]">
          <Primitive.Title className="sr-only">Recherche globale</Primitive.Title>
          <Command shouldFilter={false} label="Recherche globale">
            <div className="flex items-center gap-3 border-b px-4">
              <Icon className="size-5 text-muted-foreground" />
              <Command.Input value={query} onValueChange={setQuery} placeholder="Une personne, une tâche, un mot d’une note…" className="h-14 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground" />
            </div>
            <Command.List className="max-h-[60dvh] overflow-y-auto p-2">
              <Command.Empty className="px-3 py-8 text-center text-muted-foreground">Rien ne correspond à « {query} ».</Command.Empty>
              {results.map(([title, hits]) => (
                <Command.Group key={title} heading={title} className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-sm [&_[cmdk-group-heading]]:text-muted-foreground">
                  {hits.map((h) => (
                    <Command.Item key={h.id} value={`${title}-${h.id}`} onSelect={() => { close(); h.run(); }} className="cursor-pointer rounded-lg px-3 py-2 data-[selected=true]:bg-accent">
                      <span className="block truncate font-medium">{h.label}</span>
                      <span className="block truncate text-sm text-muted-foreground">{h.detail}</span>
                    </Command.Item>
                  ))}
                </Command.Group>
              ))}
            </Command.List>
          </Command>
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
