/** Clés d'accès des agents : création avec des droits limités, suivi et révocation. */
import { Copy, Plus } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Badge, Empty, Panel, Section } from "@/components/bits";
import { Confirm } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/fields";
import { daysUntil, relativeDate, shortDate } from "@/lib/dates";
import { api } from "@/lib/sync";
import { COLLECTIONS, type Collection } from "@/lib/types";

type Right = "read" | "write";
type Token = { id: number; name: string; scopes: Partial<Record<Collection, Right>>; createdOn: string; expiresOn: string | null; lastUsedOn: string | null };

const NAMES: Record<Collection, string> = {
  tasks: "Tâches", commitments: "Engagements", notes: "Notes et échanges", people: "Fiches des collaborateurs", leaves: "Congés et repos",
  objectives: "Objectifs", skills: "Compétences", ratings: "Niveaux de compétence", trainings: "Formations", areas: "Périmètres",
};
const ORDER = Object.keys(NAMES) as Collection[];
const all = (right: Right) => Object.fromEntries(COLLECTIONS.map((name) => [name, right]));
const PRESETS: [string, Token["scopes"]][] = [["Tâches seulement", { tasks: "write" }], ["Tout lire", all("read")], ["Tout lire et écrire", all("write")]];

const summary = (scopes: Token["scopes"]) => {
  const list = (right: Right) => ORDER.filter((name) => scopes[name] === right).map((name) => NAMES[name].toLowerCase());
  const [read, write] = [list("read"), list("write")];
  return [write.length && `Lecture et écriture : ${write.length === ORDER.length ? "tout" : write.join(", ")}`, read.length && `Lecture seule : ${read.length === ORDER.length ? "tout" : read.join(", ")}`].filter(Boolean).join(". ");
};
const copy = (text: string) => navigator.clipboard.writeText(text).then(() => toast("Copié"), () => toast.error("Copie refusée par le navigateur."));
const report = (error: unknown) => toast.error(error instanceof Error ? error.message : "Le serveur ne répond pas.");

export function ApiTokens() {
  const [tokens, setTokens] = useState<Token[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [revoking, setRevoking] = useState<Token | null>(null);
  const reload = () => api<Token[]>("/tokens").then(setTokens).catch(report);
  useEffect(() => { reload(); }, []);

  return (
    <Section title="Accès des agents" className="mt-10 max-w-[720px]" action={<Button variant="outline" size="sm" onClick={() => setCreating(true)}><Plus />Nouvelle clé</Button>}>
      <p className="mb-3 text-muted-foreground">Une clé permet à un agent de lire et d’envoyer des données, sans pouvoir rien supprimer. Ce qu’il lit part chez le fournisseur de son modèle, sauf si ce modèle tourne chez toi.</p>
      {tokens && (tokens.length ? (
        <Panel><ul className="divide-y">
          {tokens.map((t) => {
            const expired = t.expiresOn !== null && daysUntil(t.expiresOn) < 0;
            return (
              <li key={t.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
                <div className="flex-[1_1_300px]">
                  <p className="font-medium">{t.name} {expired && <Badge tone="late">Expirée</Badge>}</p>
                  <p className="text-sm text-muted-foreground">{summary(t.scopes)}</p>
                  <p className="text-sm text-muted-foreground">{t.lastUsedOn ? `Dernière utilisation : ${relativeDate(t.lastUsedOn).toLowerCase()}` : "Jamais utilisée"}{t.expiresOn ? `. Expire le ${shortDate(t.expiresOn)}` : ". Sans date de fin"}</p>
                </div>
                <Button variant="outline" size="sm" aria-label={`Révoquer la clé ${t.name}`} onClick={() => setRevoking(t)}>Révoquer</Button>
              </li>
            );
          })}
        </ul></Panel>
      ) : <Empty>Aucun agent n’a accès à tes données.</Empty>)}
      {creating && <CreateToken onClose={() => { setCreating(false); reload(); }} />}
      {revoking && <Confirm title={`Révoquer la clé « ${revoking.name} » ?`} description="L’agent perdra l’accès tout de suite. Ses données déjà envoyées restent." action="Révoquer" onClose={() => setRevoking(null)} onConfirm={() => api(`/tokens/${revoking.id}`, "DELETE").then(reload).catch(report)} />}
    </Section>
  );
}

function CreateToken({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState("");
  const [days, setDays] = useState("365");
  const [scopes, setScopes] = useState<Token["scopes"]>({ tasks: "write" });
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      setToken((await api<{ token: string }>("/tokens", "POST", { name, scopes, days: days ? Number(days) : null })).token);
    } catch (error) {
      report(error);
    }
    setBusy(false);
  }

  if (token)
    return (
      <Dialog open onClose={onClose} title="Clé créée" description="Copie-la maintenant : elle ne sera plus jamais affichée.">
        <Input readOnly aria-label="Clé de l’agent" value={token} onFocus={(e) => e.target.select()} />
        <p className="mt-3 text-sm text-muted-foreground">Range-la dans la configuration de l’agent, jamais dans une conversation ni dans git. Adresse de l’API : {location.origin}/api/v1</p>
        <div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={() => copy(token)}><Copy />Copier la clé</Button><Button onClick={onClose}>Terminé</Button></div>
      </Dialog>
    );

  return (
    <Dialog open onClose={onClose} title="Nouvelle clé" description="Donne seulement les droits dont l’agent a besoin.">
      <form onSubmit={submit} className="grid gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium">Nom de l’agent<Input required maxLength={120} className="mt-1" placeholder="Lono" value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label className="text-sm font-medium">Validité<Select className="mt-1" value={days} onChange={(e) => setDays(e.target.value)}><option value="30">30 jours</option><option value="90">90 jours</option><option value="365">1 an</option><option value="">Sans fin</option></Select></label>
        </div>
        <div className="flex flex-wrap gap-2">{PRESETS.map(([label, value]) => <Button key={label} variant="outline" size="sm" onClick={() => setScopes(value)}>{label}</Button>)}</div>
        <ul className="grid gap-1">
          {ORDER.map((key) => (
            <li key={key} className="flex items-center justify-between gap-3">
              <label htmlFor={`scope-${key}`}>{NAMES[key]}</label>
              <Select id={`scope-${key}`} className="w-44 shrink-0" value={scopes[key] ?? ""} onChange={(e) => { const { [key]: _, ...rest } = scopes; setScopes(e.target.value ? { ...rest, [key]: e.target.value as Right } : rest); }}>
                <option value="">Aucun accès</option><option value="read">Lire</option><option value="write">Lire et écrire</option>
              </Select>
            </li>
          ))}
        </ul>
        <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Annuler</Button><Button type="submit" disabled={busy || !name.trim() || !Object.keys(scopes).length}>Créer la clé</Button></div>
      </form>
    </Dialog>
  );
}
