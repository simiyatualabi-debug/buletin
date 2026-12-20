import { Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { capacityOf, numOrNull, subjTot } from "@/engine/xlsx";
import { useI18n } from "@/i18n";
import {
  RATING_KEYS,
  addSubject,
  fillFives,
  hasScore,
  newStudent,
  removeSubject,
  setScore,
  type Score,
  type Student,
} from "@/lib/state";
import { cn } from "@/lib/utils";
import { Notice, Section, type StepProps } from "./shared";

const cellInput =
  "h-9 w-12 rounded-md border border-input bg-card px-1 text-center text-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring";
const bad = "border-destructive bg-destructive/15 text-destructive font-semibold";

function outOfRange(v: Score["ca"] | undefined, max: number): boolean {
  const n = numOrNull(v);
  return n !== null && (n < 0 || n > max);
}
function totalMismatch(x: Score | undefined): boolean {
  const wt = numOrNull(x?.wt);
  const t = subjTot(x);
  return wt !== null && t !== null && Math.abs(wt - t) > 1e-9;
}
const fmt = (n: number) => String(Math.round(n * 100) / 100);

export function StepVerify({
  state,
  update,
  message,
  onCreate,
}: StepProps & { message: string | null; onCreate: () => void }) {
  const { t } = useI18n();
  const set = state.settings;
  const subjects = set.subjects;
  const cap = capacityOf(set.scheme);
  const noScore = state.students.filter((s) => s.name.trim() && !hasScore(s)).length;
  const canCreate = state.students.some((s) => s.name.trim() && hasScore(s));

  const patchStudent = (i: number, p: Partial<Student>) =>
    update((s) => ({
      ...s,
      students: s.students.map((st, k) => (k === i ? { ...st, ...p } : st)),
    }));

  return (
    <div className="space-y-4">
      {message ? <Notice>{message}</Notice> : null}
      {subjects.length > cap ? (
        <Notice tone="warn">
          {t.tooManySubjects(cap, subjects.length - cap)}
        </Notice>
      ) : null}
      {noScore > 0 ? (
        <Notice tone="warn">
          {t.noScore(noScore)}
        </Notice>
      ) : null}

      <Section
        title={t.scoresTitle}
        hint={t.scoresHint(set.caMax, set.exMax)}
      >
        <div className="-mx-4 overflow-x-auto px-4 sm:-mx-5 sm:px-5">
          <table className="border-separate border-spacing-0 text-sm">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 min-w-36 bg-card p-1 text-left font-medium">
                  {t.student}
                </th>
                {subjects.map((name, j) => (
                  <th key={j} className={cn("p-1 align-bottom", j >= cap && "opacity-50")}>
                    <div className="flex items-center gap-1">
                      <input
                        aria-label={t.subjectAria(j + 1)}
                        className="h-9 w-32 rounded-md border border-input bg-card px-2 text-xs font-semibold uppercase outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                        value={name}
                        onChange={(e) =>
                          update((s) => ({
                            ...s,
                            settings: {
                              ...s.settings,
                              subjects: s.settings.subjects.map((x, k) =>
                                k === j ? e.target.value.toUpperCase() : x,
                              ),
                            },
                          }))
                        }
                      />
                      <button
                        type="button"
                        aria-label={t.deleteSubjectAria(name || String(j + 1))}
                        className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted"
                        onClick={() => {
                          if (confirm(t.confirmDeleteSubject(name)))
                            update((s) => removeSubject(s, j));
                        }}
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                    <div className="mt-1 grid grid-cols-3 gap-1 text-center text-xs font-normal text-muted-foreground">
                      <span>CA</span>
                      <span>{t.colExam}</span>
                      <span>{t.total}</span>
                    </div>
                  </th>
                ))}
                <th className="p-1" />
              </tr>
            </thead>
            <tbody>
              {state.students.map((st, i) => (
                <tr key={i}>
                  <td className="sticky left-0 z-10 bg-card p-1">
                    <input
                      aria-label={t.studentNameAria(i + 1)}
                      className="h-9 w-36 rounded-md border border-input bg-card px-2 text-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring sm:w-52"
                      value={st.name}
                      onChange={(e) => patchStudent(i, { name: e.target.value })}
                    />
                  </td>
                  {subjects.map((sub, j) => {
                    const x = st.scores[j];
                    const tot = subjTot(x);
                    const mism = totalMismatch(x);
                    return (
                      <td key={j} className={cn("p-1", j >= cap && "opacity-50")}>
                        <div className="grid grid-cols-3 items-center gap-1">
                          <input
                            aria-label={`CA ${sub} — ${st.name}`}
                            inputMode="decimal"
                            className={cn(cellInput, outOfRange(x?.ca, set.caMax) && bad)}
                            value={x?.ca ?? ""}
                            onChange={(e) => update((s) => setScore(s, i, j, "ca", e.target.value))}
                          />
                          <input
                            aria-label={`${t.examAria} ${sub} — ${st.name}`}
                            inputMode="decimal"
                            className={cn(cellInput, outOfRange(x?.ex, set.exMax) && bad)}
                            value={x?.ex ?? ""}
                            onChange={(e) => update((s) => setScore(s, i, j, "ex", e.target.value))}
                          />
                          <span
                            title={mism ? t.writtenTotal(String(x?.wt)) : undefined}
                            className={cn(
                              "grid h-9 w-12 place-items-center rounded-md text-sm font-semibold",
                              mism ? "bg-warning/25 ring-1 ring-warning" : "bg-muted",
                            )}
                          >
                            {tot === null ? "" : fmt(tot)}
                            {mism ? <span className="sr-only">{t.sheetSr(String(x?.wt))}</span> : null}
                          </span>
                        </div>
                      </td>
                    );
                  })}
                  <td className="p-1">
                    <button
                      type="button"
                      aria-label={t.deleteStudentAria(st.name, i + 1)}
                      className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => {
                        if (!hasScore(st) || confirm(t.confirmDeleteStudent(st.name)))
                          update((s) => ({ ...s, students: s.students.filter((_, k) => k !== i) }));
                      }}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {state.students.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t.noStudents}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => update((s) => ({ ...s, students: [...s.students, newStudent()] }))}
          >
            <Plus className="size-4" />
            {t.addStudent}
          </Button>
          <Button variant="secondary" onClick={() => update((s) => addSubject(s, ""))}>
            <Plus className="size-4" />
            {t.addSubject}
          </Button>
        </div>
      </Section>

      {set.showBehav ? (
        <Section
          title={t.behavSectionTitle}
          hint={t.behavSectionHint}
        >
          <div className="-mx-4 overflow-x-auto px-4 sm:-mx-5 sm:px-5">
            <table className="border-separate border-spacing-0 text-sm">
              <thead>
                <tr className="text-xs text-muted-foreground">
                  <th className="sticky left-0 z-10 min-w-36 bg-card p-1 text-left font-medium">
                    {t.student}
                  </th>
                  <th className="p-1 font-medium">{t.present}</th>
                  <th className="p-1 font-medium">{t.absent}</th>
                  {RATING_KEYS.map((k) => (
                    <th key={k} className="p-1 font-medium">
                      {t.ratings[k]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {state.students.map((st, i) => (
                  <tr key={i}>
                    <td className="sticky left-0 z-10 max-w-36 truncate bg-card p-1 sm:max-w-52">
                      {st.name || "—"}
                    </td>
                    {(["present", "absent"] as const).map((f) => (
                      <td key={f} className="p-1 text-center">
                        <input
                          aria-label={`${f === "present" ? t.present : t.absent} — ${st.name}`}
                          inputMode="numeric"
                          className={cellInput}
                          value={st[f] ?? ""}
                          onChange={(e) =>
                            patchStudent(i, { [f]: e.target.value === "" ? null : e.target.value })
                          }
                        />
                      </td>
                    ))}
                    {RATING_KEYS.map((k) => {
                      const n = numOrNull(st.r[k]);
                      return (
                        <td key={k} className="p-1 text-center">
                          <input
                            aria-label={`${t.ratings[k]} — ${st.name}`}
                            inputMode="numeric"
                            className={cn(cellInput, n !== null && (n < 1 || n > 5) && bad)}
                            value={st.r[k] ?? ""}
                            onChange={(e) =>
                              patchStudent(i, {
                                r: { ...st.r, [k]: e.target.value === "" ? null : e.target.value },
                              })
                            }
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Button variant="secondary" onClick={() => update(fillFives)}>
            {t.fillFives}
          </Button>
        </Section>
      ) : null}

      <div className="flex flex-col items-end gap-2">
        {!canCreate ? (
          <p className="text-sm text-muted-foreground">
            {t.needScore}
          </p>
        ) : null}
        <Button size="lg" disabled={!canCreate} onClick={onCreate}>
          {t.createReports}
        </Button>
      </div>
    </div>
  );
}
