import { useEffect, useState, type FormEvent } from "react";
import { App, useTheme } from "@/App";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/fields";
import { useData } from "@/lib/store";
import { load, login, useSync } from "@/lib/sync";

/** Affiche l'application une fois connecté et les données chargées. */
export function Gate() {
  const { phase } = useSync();
  useEffect(() => { if (phase === "loading") load(); }, [phase]);

  if (phase === "ready") return <App />;
  if (phase === "loading") return null;
  return <Welcome offline={phase === "offline"} />;
}

function Welcome({ offline }: { offline: boolean }) {
  useTheme(useData().settings.theme);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(await login(password));
    setBusy(false);
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-sidebar p-4">
      <div className="w-full max-w-sm rounded-2xl bg-card p-6">
        <h1 className="text-2xl font-semibold tracking-tight">Manager Hub</h1>
        {offline ? (
          <>
            <p className="mt-2 mb-5 text-muted-foreground">Le serveur ne répond pas. Vérifie qu’il est lancé.</p>
            <Button className="w-full" onClick={load}>Réessayer</Button>
          </>
        ) : (
          <form onSubmit={submit} className="mt-5">
            <input type="text" name="username" autoComplete="username" value="manager-hub" readOnly hidden />
            <label htmlFor="password" className="mb-1 block text-sm font-medium">Mot de passe</label>
            <Input id="password" type="password" autoComplete="current-password" autoFocus value={password} aria-invalid={!!error || undefined} aria-describedby="login-error" onChange={(e) => { setPassword(e.target.value); setError(""); }} />
            <p id="login-error" role="alert" className="mt-1 min-h-5 text-sm text-late">{error}</p>
            <Button type="submit" className="mt-2 w-full" disabled={busy || !password}>Se connecter</Button>
          </form>
        )}
      </div>
    </main>
  );
}
