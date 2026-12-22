import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Moon, Sun } from "lucide-react";
import { StepPhotos, type Photos, type Reads } from "@/components/steps/StepPhotos";
import { StepReports } from "@/components/steps/StepReports";
import { StepSettings } from "@/components/steps/StepSettings";
import { StepVerify } from "@/components/steps/StepVerify";
import type { Update } from "@/components/steps/shared";
import { LANGS, useI18n } from "@/i18n";
import { defaultState, loadState, saveState, type AppState } from "@/lib/state";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Bulletins par photo" },
      {
        name: "description",
        content:
          "Photographiez la feuille de notes, vérifiez les notes lues par l'IA et obtenez un bulletin Excel par élève.",
      },
      { property: "og:title", content: "Bulletins par photo" },
      {
        property: "og:description",
        content:
          "Photographiez la feuille de notes, vérifiez les notes lues par l'IA et obtenez un bulletin Excel par élève.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

const THEME_KEY = "bulletins_theme";

function Index() {
  const [state, setState] = useState<AppState>(defaultState);
  const [ready, setReady] = useState(false);
  const [dark, setDark] = useState(false);
  // Les photos et les lectures restent en mémoire quand on change d'onglet.
  const [photos, setPhotos] = useState<Photos>({ sheet: [], behav: [] });
  const [reads, setReads] = useState<Reads>({ sheet: null, behav: null });
  const readInfo = reads.sheet ?? reads.behav;
  const { lang, t, setLang } = useI18n();

  // Le stockage du navigateur n'est lu qu'après l'affichage initial.
  useEffect(() => {
    setState(loadState());
    const t = localStorage.getItem(THEME_KEY);
    setDark(t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches);
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) saveState(state);
  }, [state, ready]);
  useEffect(() => {
    if (ready) document.documentElement.classList.toggle("dark", dark);
  }, [dark, ready]);

  const update: Update = (fn) => setState(fn);
  const go = (step: number) => {
    setState((s) => ({ ...s, step }));
    window.scrollTo({ top: 0 });
  };
  const step = state.step;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b bg-card">
        <div className="mx-auto grid w-full max-w-5xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <img src="/favicon.svg" alt="" className="size-9 shrink-0 rounded-lg" />
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold leading-tight">Bulletins par photo</h1>
              <p className="truncate text-xs text-muted-foreground">
                {state.settings.cls} · {state.settings.term} · {state.settings.year}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <div
              role="group"
              aria-label={t.language}
              className="flex h-10 items-center rounded-lg border p-0.5 text-xs font-semibold"
            >
              {LANGS.map((l) => (
                <button
                  key={l}
                  type="button"
                  aria-pressed={lang === l}
                  onClick={() => setLang(l)}
                  className={cn(
                    "h-full rounded-md px-2.5 uppercase",
                    lang === l
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                  )}
                >
                  {l}
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-label={dark ? t.themeToLight : t.themeToDark}
              className="grid size-10 shrink-0 place-items-center rounded-lg border hover:bg-accent"
              onClick={() => {
                localStorage.setItem(THEME_KEY, dark ? "light" : "dark");
                setDark(!dark);
              }}
            >
              {dark ? <Sun className="size-5" /> : <Moon className="size-5" />}
            </button>
          </div>
        </div>
        <nav aria-label={t.stepsNav} className="mx-auto w-full max-w-5xl px-2 pb-2 sm:px-4">
          <ol className="grid grid-cols-4 gap-1">
            {t.steps.map((label, i) => {
              const n = i + 1;
              const active = n === step;
              return (
                <li key={n}>
                  <button
                    type="button"
                    aria-current={active ? "step" : undefined}
                    disabled={!ready}
                    onClick={() => go(n)}
                    className={cn(
                      "flex w-full flex-col items-center gap-1 rounded-lg px-1 py-2 text-xs font-medium sm:flex-row sm:justify-center sm:gap-2 sm:text-sm",
                      active
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-6 place-items-center rounded-full text-xs font-bold",
                        active ? "bg-primary-foreground text-primary" : "bg-muted text-foreground",
                      )}
                    >
                      {n}
                    </span>
                    {label}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-3 py-4 sm:px-4 sm:py-6">
        {!ready ? null : step === 1 ? (
          <StepSettings state={state} update={update} onNext={() => go(2)} />
        ) : step === 2 ? (
          <StepPhotos
            state={state}
            update={update}
            photos={photos}
            setPhotos={setPhotos}
            reads={reads}
            onRead={(kind, r) => setReads((prev) => ({ ...prev, [kind]: r }))}
            onContinue={() => go(3)}
            onManual={() => {
              setReads({ sheet: null, behav: null });
              go(3);
            }}
          />
        ) : step === 3 ? (
          <StepVerify
            state={state}
            update={update}
            message={readInfo ? t.readDone(readInfo.matched, readInfo.added) : null}
            onCreate={() => go(4)}
          />
        ) : (
          <StepReports state={state} onBack={() => go(3)} />
        )}
      </main>

      <footer className="px-4 pb-6 text-center text-xs text-muted-foreground">{t.footer}</footer>
    </div>
  );
}
