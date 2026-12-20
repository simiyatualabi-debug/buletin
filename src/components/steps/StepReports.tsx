import { useEffect, useState } from "react";
import { Download, FileSpreadsheet, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  TemplateMissingError,
  buildAll,
  zipReports,
  type ReportFile,
  type TemplateKey,
} from "@/engine/xlsx";
import { useI18n } from "@/i18n";
import { downloadBlob } from "@/lib/images";
import type { AppState } from "@/lib/state";
import { Notice, Section } from "./shared";

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const fmt = (n: number | null) => (n === null ? "—" : String(Math.round(n * 100) / 100));

type Status =
  | { s: "loading" }
  | { s: "done"; files: ReportFile[]; zip: Blob }
  | { s: "error"; missing: TemplateKey | null };

export function StepReports({ state, onBack }: { state: AppState; onBack: () => void }) {
  const { t } = useI18n();
  const [status, setStatus] = useState<Status>({ s: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setStatus({ s: "loading" });
    (async () => {
      try {
        const files = await buildAll(state.settings, state.students);
        // Le ZIP est préparé d'avance pour que le bouton télécharge tout de suite.
        const zip = await zipReports(files);
        if (alive) setStatus({ s: "done", files, zip });
      } catch (e) {
        if (!alive) return;
        console.error(e);
        setStatus({ s: "error", missing: e instanceof TemplateMissingError ? e.key : null });
      }
    })();
    return () => {
      alive = false;
    };
    // Recréé uniquement à l'ouverture de l'étape ou sur « Réessayer ».
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  return (
    <div className="space-y-4">
      {status.s === "loading" ? (
        <Section title={t.creating}>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> {t.filling}
          </p>
        </Section>
      ) : null}

      {status.s === "error" ? (
        <Notice tone="error">
          <p>{status.missing ? t.templateMissing(status.missing) : t.reportsFailed}</p>
          <Button variant="outline" size="sm" className="mt-2" onClick={() => setAttempt((n) => n + 1)}>
            {t.retry}
          </Button>
        </Notice>
      ) : null}

      {status.s === "done" ? (
        <Section
          title={t.reportsReady(status.files.length)}
          hint={t.classLine(state.settings.cls, state.settings.term, state.settings.year)}
        >
          <Button
            size="lg"
            className="w-full sm:w-auto"
            disabled={status.files.length === 0}
            onClick={() =>
              downloadBlob(
                status.zip,
                `Report Cards ${state.settings.cls}`.replace(/[^A-Za-z0-9 ._-]/g, "") + ".zip",
              )
            }
          >
            <Download className="size-4" />
            {t.downloadAll}
          </Button>
          <ul className="divide-y rounded-lg border">
            {status.files.map((f, i) => (
              <li
                key={f.fileName}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-medium">
                    <FileSpreadsheet className="size-4 shrink-0 text-primary" />
                    <span className="truncate">
                      {i + 1}. {f.student.name}
                    </span>
                  </p>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {t.totalAvg(fmt(f.total), fmt(f.avg), f.grade)}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  aria-label={t.downloadAria(f.student.name)}
                  onClick={() => downloadBlob(new Blob([f.data.slice()], { type: XLSX_MIME }), f.fileName)}
                >
                  <Download className="size-4" />
                  <span className="hidden sm:inline">{t.download}</span>
                </Button>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      <Button variant="outline" onClick={onBack}>
        {t.editScores}
      </Button>
    </div>
  );
}
