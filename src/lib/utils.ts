import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const initials = (name: string) =>
  name.split(/[\s-]+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

/** Comparaison sans accents ni majuscules, pour la recherche. */
export const fold = (text: string) =>
  text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export const plural = (n: number, one: string, many = one + "s") => `${n} ${n > 1 ? many : one}`;
