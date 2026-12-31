/** Navigation par ancre : #taches, #collaborateurs-p1. Fonctionne sans serveur. */
import { useSyncExternalStore } from "react";

const subscribe = (notify: () => void) => {
  addEventListener("hashchange", notify);
  return () => removeEventListener("hashchange", notify);
};

export function useRoute() {
  const hash = useSyncExternalStore(subscribe, () => location.hash.slice(1));
  const cut = hash.indexOf("-");
  return cut < 0 ? { page: hash, id: "" } : { page: hash.slice(0, cut), id: hash.slice(cut + 1) };
}

export const go = (page: string, id = "") => {
  location.hash = id ? `${page}-${id}` : page;
};
