/**
 * Échanges avec l'API. L'écran n'attend jamais le serveur : on compare les données affichées
 * à la dernière version enregistrée, et on envoie seulement la différence.
 */
import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { DEMO, getData, setPersistence, show } from "./store";
import { COLLECTIONS, type Data } from "./types";

type Status = { phase: "loading" | "login" | "ready" | "offline"; saving: boolean; problem: boolean };
type Snapshot = { revision: number; data: Data };

let status: Status = { phase: DEMO ? "ready" : "loading", saving: false, problem: false };
let saved: Snapshot | null = null;
let retry: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(patch: Partial<Status>) {
  status = { ...status, ...patch };
  listeners.forEach((notify) => notify());
}

export const useSync = () =>
  useSyncExternalStore((notify) => {
    listeners.add(notify);
    return () => listeners.delete(notify);
  }, () => status);

class ApiError extends Error {
  constructor(readonly code: number, message: string) {
    super(message);
  }
}

export async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const detail = (await response.json().catch(() => null))?.detail;
    throw new ApiError(response.status, typeof detail === "string" ? detail : "Une valeur saisie n’est pas acceptée.");
  }
  return response.status === 204 ? (undefined as T) : response.json();
}

/** Texte identique pour deux éléments égaux, quel que soit l'ordre de leurs champs. */
const print = (value: unknown): string =>
  JSON.stringify(value, (_, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v));

/** Ce qui sépare deux versions des données. */
function difference(before: Data, after: Data) {
  const upsert: Record<string, unknown[]> = {};
  const remove: Record<string, string[]> = {};
  for (const name of COLLECTIONS) {
    const old = new Map<string, string>(before[name].map((item) => [item.id, print(item)]));
    const changed = after[name].filter((item) => old.get(item.id) !== print(item));
    const kept = new Set(after[name].map((item) => item.id));
    const gone = before[name].filter((item) => !kept.has(item.id)).map((item) => item.id);
    if (changed.length) upsert[name] = changed;
    if (gone.length) remove[name] = gone;
  }
  const settings = print(before.settings) === print(after.settings) ? undefined : after.settings;
  return { upsert, remove, settings };
}

/**
 * Rejoue mes modifications sur la version du serveur, par exemple quand un agent a écrit entre-temps.
 * Rend null si le même élément a changé des deux côtés.
 */
function rebase(base: Data, mine: Data, theirs: Data): Data | null {
  const local = difference(base, mine);
  const remote = difference(base, theirs);
  const result = structuredClone(theirs);
  for (const name of COLLECTIONS) {
    const changed = (local.upsert[name] ?? []) as { id: string }[];
    const removed = new Set(local.remove[name] ?? []);
    const touched = new Set([...((remote.upsert[name] ?? []) as { id: string }[]).map((x) => x.id), ...(remote.remove[name] ?? [])]);
    if (changed.some((x) => touched.has(x.id)) || [...removed].some((id) => touched.has(id))) return null;
    const list = (result[name] as { id: string }[]).filter((x) => !removed.has(x.id));
    for (const item of changed) {
      const index = list.findIndex((x) => x.id === item.id);
      if (index < 0) list.push(item);
      else list[index] = item;
    }
    (result[name] as { id: string }[]) = list;
  }
  if (local.settings) {
    if (remote.settings) return null;
    result.settings = local.settings;
  }
  return result;
}

/** Vrai si les données ont pu être fusionnées. */
async function merge() {
  const next = await api<Snapshot>("/data");
  const merged = rebase(saved!.data, getData(), next.data);
  saved = next;
  show(merged ?? next.data);
  return merged !== null;
}

async function flush() {
  if (!saved || status.saving) return;
  clearTimeout(retry);
  set({ saving: true });
  try {
    // De nouvelles modifications peuvent arriver pendant l'envoi : on boucle.
    while (getData() !== saved.data) {
      const sent = getData();
      const result: { revision: number } = await api("/data", "PATCH", { revision: saved.revision, ...difference(saved.data, sent) });
      saved = { revision: result.revision, data: sent };
    }
    set({ saving: false, problem: false });
  } catch (error) {
    set({ saving: false });
    if (!(error instanceof ApiError) || error.code >= 500) {
      // Serveur injoignable : rien n'est perdu à l'écran, on réessaie.
      set({ problem: true });
      retry = setTimeout(flush, 4000);
    } else if (error.code === 401) {
      set({ phase: "login" });
    } else if (error.code === 409 && (await merge().catch(() => false))) {
      await flush();
    } else {
      toast.error(error.code === 409
        ? "Le même élément a changé ailleurs. Ta dernière modification n’est pas gardée, refais-la."
        : `Modification refusée : ${error.message}`, { duration: 10_000 });
      await load();
    }
  }
}

/** Charge les données du serveur et les affiche. */
export async function load() {
  try {
    const next = await api<Snapshot>("/data");
    saved = next;
    show(next.data);
    set({ phase: "ready", problem: false });
  } catch (error) {
    set({ phase: error instanceof ApiError && error.code === 401 ? "login" : "offline" });
  }
}

export async function login(password: string) {
  try {
    await api("/session", "POST", { password });
  } catch (error) {
    return error instanceof ApiError ? error.message : "Le serveur ne répond pas.";
  }
  // Session expirée en pleine saisie : on envoie ce qui restait à enregistrer.
  if (saved && getData() !== saved.data) {
    set({ phase: "ready" });
    await flush();
  } else await load();
  return "";
}

export async function logout() {
  try {
    await api("/session", "DELETE");
    location.reload();
  } catch {
    toast.error("Déconnexion impossible : le serveur ne répond pas.");
  }
}

if (!DEMO) {
  setPersistence(flush);
  // Ancienne maquette : ses données n'ont plus à rester dans le navigateur.
  try { localStorage.removeItem("manager-hub:v1"); } catch { /* stockage bloqué */ }
  addEventListener("beforeunload", (event) => {
    if (saved && getData() !== saved.data) event.preventDefault();
  });
  // Retour sur l'onglet, puis toutes les 30 secondes : récupère ce qu'un agent ou un autre appareil a écrit.
  document.addEventListener("visibilitychange", refresh);
  setInterval(refresh, 30_000);
}

async function refresh() {
  if (document.hidden || status.phase !== "ready" || !saved || getData() !== saved.data) return;
  const before = saved;
  const current = await api<{ revision: number }>("/data/revision").catch(() => null);
  if (!current || current.revision === before.revision) return;
  const next = await api<Snapshot>("/data").catch(() => null);
  if (next && saved === before && getData() === before.data) {
    saved = next;
    show(next.data);
  }
}
