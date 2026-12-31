import { BookOpen, CalendarDays, CheckCircle2, Grid3x3, Handshake, LayoutDashboard, ListChecks, Menu as MenuIcon, Moon, Network, NotebookPen, Plus, MessageCircle, Search as SearchIcon, Settings, Sun, Target, Users, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Toaster } from "sonner";
import { TopicDialog } from "@/components/exchange";
import { FormHost, openForm } from "@/components/forms";
import { Search } from "@/components/Search";
import { Button } from "@/components/ui/button";
import { Menu } from "@/components/ui/menu";
import { useRoute } from "@/lib/router";
import { change, DEMO, useData } from "@/lib/store";
import { useSync } from "@/lib/sync";
import { cn } from "@/lib/utils";
import { Commitments } from "@/pages/Commitments";
import { Dashboard } from "@/pages/Dashboard";
import { Leaves } from "@/pages/Leaves";
import { Notes } from "@/pages/Notes";
import { Objectives } from "@/pages/Objectives";
import { Organization } from "@/pages/Organization";
import { People } from "@/pages/People";
import { PersonPage } from "@/pages/PersonPage";
import { Review } from "@/pages/Review";
import { SettingsPage } from "@/pages/SettingsPage";
import { Skills } from "@/pages/Skills";
import { Tasks } from "@/pages/Tasks";
import { Trainings } from "@/pages/Trainings";

const NAV = [
  { title: "Mon quotidien", items: [
    { page: "accueil", label: "Tableau de bord", icon: LayoutDashboard, view: Dashboard },
    { page: "taches", label: "Tâches", icon: CheckCircle2, view: Tasks },
    { page: "engagements", label: "Engagements", icon: Handshake, view: Commitments },
    { page: "notes", label: "Notes", icon: NotebookPen, view: Notes },
    { page: "revue", label: "Revue de la semaine", icon: ListChecks, view: Review },
  ] },
  { title: "Mon équipe", items: [
    { page: "collaborateurs", label: "Collaborateurs", icon: Users, view: People },
    { page: "objectifs", label: "Objectifs", icon: Target, view: Objectives },
    { page: "competences", label: "Compétences", icon: Grid3x3, view: Skills },
    { page: "formations", label: "Formations", icon: BookOpen, view: Trainings },
    { page: "conges", label: "Congés", icon: CalendarDays, view: Leaves },
    { page: "organisation", label: "Organisation", icon: Network, view: Organization },
  ] },
];

function SaveStatus() {
  const { saving, problem } = useSync();
  return <p role="status" className="px-3 pb-1 text-[13px] text-white/75">{problem ? "Non enregistré, nouvel essai en cours" : saving ? "Enregistrement…" : "Enregistré"}</p>;
}

/** Applique le thème choisi et suit celui du système en mode automatique. */
export function useTheme(theme: "light" | "dark" | "system") {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const query = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const next = theme === "system" ? query.matches : theme === "dark";
      document.documentElement.classList.toggle("dark", next);
      setDark(next);
    };
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, [theme]);
  return dark;
}

export function App() {
  const { page, id } = useRoute();
  const { settings, people } = useData();
  const dark = useTheme(settings.theme);
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const [topic, setTopic] = useState(false);

  useEffect(() => { setMenu(false); scrollTo(0, 0); }, [page, id]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setSearch(true); }
      if (e.key === "Escape") setMenu(false);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  const item = NAV.flatMap((g) => g.items).find((i) => i.page === page);
  const View = item?.view ?? Dashboard;
  const active = page === "reglages" ? page : (item?.page ?? "accueil");
  const link = (to: string) =>
    cn("flex h-11 items-center gap-3 rounded-lg px-3 font-medium outline-offset-[-2px] focus-visible:outline-white md:h-10",
      active === to ? "bg-(--sidebar-active) text-(--sidebar-active-ink)" : "text-white/90 hover:bg-white/12");

  return (
    <div className="min-h-dvh lg:pl-60">
      {menu && <div className="fixed inset-0 z-30 bg-[#070a1a]/55 lg:hidden" onClick={() => setMenu(false)} />}
      <aside className={cn("fixed inset-y-0 left-0 z-30 flex w-60 flex-col overflow-y-auto bg-sidebar p-3 text-white lg:visible lg:translate-x-0", menu ? "translate-x-0" : "invisible -translate-x-full")}>
        <div className="flex h-12 items-center justify-between px-3">
          <a href="#accueil" className="text-lg font-semibold tracking-tight">Manager Hub</a>
          <button type="button" aria-label="Fermer le menu" onClick={() => setMenu(false)} className="-mr-3 grid size-11 place-items-center lg:hidden"><X className="size-5" /></button>
        </div>
        <nav aria-label="Navigation principale" className="mt-2 flex-1">
          {NAV.map((group) => (
            <div key={group.title} className="mb-4">
              <p className="px-3 py-1.5 text-[13px] text-white/75">{group.title}</p>
              {group.items.map(({ page: to, label, icon: Icon }) => (
                <a key={to} href={`#${to}`} aria-current={active === to ? "page" : undefined} className={link(to)}><Icon className="size-[18px]" />{label}</a>
              ))}
            </div>
          ))}
        </nav>
        <a href="#reglages" aria-current={active === "reglages" ? "page" : undefined} className={link("reglages")}><Settings className="size-[18px]" />Réglages</a>
        <p className="px-3 pt-3 text-[13px] text-white/75">Version {__VERSION__}{import.meta.env.DEV && " (dev)"}</p>
        {DEMO ? <p className="px-3 pt-3 pb-1 text-[13px] text-white/75">Démo, données fictives</p> : <SaveStatus />}
      </aside>

      <header className="sticky top-0 z-20 flex h-16 items-center gap-2 border-b bg-background px-4 md:px-8">
        <Button variant="ghost" size="icon" className="-ml-2 lg:hidden" aria-label="Ouvrir le menu" aria-expanded={menu} onClick={() => setMenu(true)}><MenuIcon /></Button>
        <button type="button" onClick={() => setSearch(true)} className="flex h-11 max-w-md flex-1 items-center gap-3 rounded-lg bg-muted px-3 text-muted-foreground hover:text-foreground md:h-10">
          <SearchIcon className="size-[18px] shrink-0" /><span className="truncate">Rechercher</span><kbd className="ml-auto hidden font-sans text-[13px] md:inline">Ctrl K</kbd>
        </button>
        <span className="hidden flex-1 md:block" />
        <Button variant="ghost" size="icon" aria-label={dark ? "Passer au thème clair" : "Passer au thème sombre"} onClick={() => change((d) => { d.settings.theme = dark ? "light" : "dark"; })}>{dark ? <Sun /> : <Moon />}</Button>
        <Menu
          trigger={<Button aria-label="Créer" className="px-3 sm:px-4"><Plus /><span className="hidden sm:inline">Créer</span></Button>}
          items={[
            { label: "Tâche", icon: <CheckCircle2 />, onSelect: () => openForm("tasks") },
            ...(people.length ? [{ label: "Sujet à aborder", icon: <MessageCircle />, onSelect: () => setTopic(true) }] : []),
            { label: "Note", icon: <NotebookPen />, onSelect: () => openForm("notes") },
            ...(people.length ? [{ label: "Absence", icon: <CalendarDays />, onSelect: () => openForm("leaves") }] : []),
            { label: "Engagement", icon: <Handshake />, onSelect: () => openForm("commitments") },
            { label: "Objectif", icon: <Target />, onSelect: () => openForm("objectives") },
          ]}
        />
      </header>

      <main className="mx-auto max-w-[1240px] px-4 py-6 md:px-8 md:py-8">
        {page === "reglages" ? <SettingsPage /> : page === "collaborateurs" && id ? <PersonPage key={id} id={id} /> : <View />}
      </main>

      <Search open={search} onClose={() => setSearch(false)} />
      {topic && <TopicDialog personId={page === "collaborateurs" ? id : ""} onClose={() => setTopic(false)} />}
      <FormHost />
      <Toaster theme={dark ? "dark" : "light"} position="bottom-center" toastOptions={{ className: "!font-sans" }} />
    </div>
  );
}
