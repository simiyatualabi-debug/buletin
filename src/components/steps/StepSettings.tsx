import { useEffect, useState } from "react";
import { Users } from "lucide-react";
import { StudentCombobox } from "@/components/StudentCombobox";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CLASS_NAMES, rosterFor } from "@/data/roster";
import { useI18n } from "@/i18n";
import {
  changeClass,
  loadClass,
  outsidersWithScores,
  pickStudent,
  setClass,
  setScheme,
  type Scheme,
  type Settings,
} from "@/lib/state";
import { Field, Section, type StepProps } from "./shared";

function NumSelect({
  id,
  value,
  options,
  onChange,
}: {
  id: string;
  value: number;
  options: number[];
  onChange: (n: number) => void;
}) {
  const opts = options.includes(value) ? options : [...options, value].sort((a, b) => a - b);
  return (
    <Select value={String(value)} onValueChange={(v) => onChange(Number(v))}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {opts.map((o) => (
          <SelectItem key={o} value={String(o)}>
            {o}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function confirmLoadClassText(lang: "fr" | "en", n: number, cls: string): string {
  return lang === "fr"
    ? `${n} élève${n > 1 ? "s" : ""} d'une autre classe ${n > 1 ? "ont" : "a"} des notes et ${n > 1 ? "seront retirés" : "sera retiré"} de la liste (classe ${cls}). Continuer ?`
    : `${n} student${n === 1 ? "" : "s"} from another class ${n === 1 ? "has" : "have"} scores and will be removed from the list (class ${cls}). Continue?`;
}

export function StepSettings({ state, update, onNext }: StepProps & { onNext: () => void }) {
  const { t, lang } = useI18n();
  const set = state.settings;
  const patch = (p: Partial<Settings>) =>
    update((s) => ({ ...s, settings: { ...s.settings, ...p } }));
  const classCount = rosterFor(set.cls).length;

  const subjectsText = set.subjects.join("\n");
  const [subjDraft, setSubjDraft] = useState(subjectsText);
  useEffect(() => setSubjDraft(subjectsText), [subjectsText]);
  const commitSubjects = () =>
    patch({
      subjects: subjDraft
        .split("\n")
        .map((x) => x.trim().toUpperCase())
        .filter(Boolean),
    });

  return (
    <div className="space-y-4">
      <Section title={t.studentClassTitle} hint={t.studentClassHint}>
        <StudentCombobox onPick={(name, cls) => update((s) => pickStudent(s, name, cls))} />
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            disabled={classCount === 0}
            onClick={() => {
              const out = outsidersWithScores(state).length;
              if (out > 0 && !window.confirm(confirmLoadClassText(lang, out, set.cls))) return;
              update(loadClass);
            }}
          >
            <Users className="size-4" />
            {t.loadClass(classCount)}
          </Button>
          <p className="text-sm text-muted-foreground">
            {t.listCount(state.students.length, set.cls)}
          </p>
        </div>
      </Section>

      <Section title={t.classPeriodTitle}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t.classLabel} htmlFor="cls">
            <Input
              id="cls"
              list="class-list"
              value={set.cls}
              onChange={(e) => update((s) => changeClass(s, e.target.value.toUpperCase()))}
            />
            <datalist id="class-list">
              {CLASS_NAMES.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Field>
          <Field label={t.term} htmlFor="term">
            <Input
              id="term"
              list="term-list"
              value={set.term}
              onChange={(e) => patch({ term: e.target.value.toUpperCase() })}
            />
            <datalist id="term-list">
              <option value="FIRST TERM" />
              <option value="SECOND TERM" />
              <option value="THIRD TERM" />
            </datalist>
          </Field>
          <Field label={t.reportTitle} htmlFor="title" className="sm:col-span-2">
            <Input
              id="title"
              value={set.title}
              onChange={(e) => patch({ title: e.target.value, titleAuto: false })}
            />
            <label className="flex items-center gap-2 pt-1 text-sm text-muted-foreground">
              <Checkbox
                checked={set.titleAuto}
                onCheckedChange={(v) => {
                  const on = v === true;
                  update((s) => {
                    const next = { ...s, settings: { ...s.settings, titleAuto: on } };
                    return on ? setClass(next, next.settings.cls) : next;
                  });
                }}
              />
              {t.autoTitle}
            </label>
          </Field>
          <Field label={t.year} htmlFor="year">
            <Input id="year" value={set.year} onChange={(e) => patch({ year: e.target.value })} />
          </Field>
          <Field label={t.daysOpen} htmlFor="days">
            <Input
              id="days"
              inputMode="numeric"
              value={set.daysOpen ?? ""}
              onChange={(e) => patch({ daysOpen: e.target.value })}
            />
          </Field>
          <Field label={t.nextTerm} htmlFor="next">
            <Input
              id="next"
              value={set.nextTerm}
              onChange={(e) => patch({ nextTerm: e.target.value })}
            />
          </Field>
        </div>
      </Section>

      <Section title={t.scaleTitle}>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <Field label={t.caMax} htmlFor="camax">
            <NumSelect
              id="camax"
              value={set.caMax}
              options={[10, 15, 20, 25, 30, 40]}
              onChange={(n) => patch({ caMax: n })}
            />
          </Field>
          <Field label={t.exMax} htmlFor="exmax">
            <NumSelect
              id="exmax"
              value={set.exMax}
              options={[30, 40, 50, 60, 70]}
              onChange={(n) => patch({ exMax: n })}
            />
          </Field>
          <Field label={t.totalPerSubject} htmlFor="tot">
            <Input id="tot" readOnly value={set.caMax + set.exMax} className="bg-muted" />
          </Field>
          <Field label={t.colsOnPhoto} htmlFor="layout" className="col-span-2 sm:col-span-1">
            <Select
              value={set.layout}
              onValueChange={(v) => patch({ layout: v === "3" ? "3" : "2" })}
            >
              <SelectTrigger id="layout" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="2">{t.cols2}</SelectItem>
                <SelectItem value="3">{t.cols3}</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label={t.gradeType} htmlFor="scheme" className="col-span-2">
            <Select
              value={set.scheme}
              onValueChange={(v) => update((s) => setScheme(s, v as Scheme))}
            >
              <SelectTrigger id="scheme" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="waec">{t.schemeWaec}</SelectItem>
                <SelectItem value="nursery">{t.schemeNursery}</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>
      </Section>

      <Section title={t.thresholdsTitle} hint={t.thresholdsHint}>
        <div className="grid gap-2 sm:grid-cols-2">
          {set.scale.map((row, i) => {
            const isLast = i === set.scale.length - 1;
            return (
              <div
                key={row.code}
                className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-2 rounded-lg bg-muted/60 px-3 py-1.5"
              >
                <span className="font-semibold">{row.code}</span>
                <span className="truncate text-sm text-muted-foreground">{row.remark}</span>
                {isLast ? (
                  <span className="text-sm text-muted-foreground">{t.below}</span>
                ) : (
                  <span className="flex items-center gap-1 text-sm">
                    <Input
                      aria-label={t.thresholdAria(row.code)}
                      inputMode="decimal"
                      className="h-8 w-16 bg-card text-right"
                      value={row.min}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value.replace(",", "."));
                        patch({
                          scale: set.scale.map((r, k) =>
                            k === i ? { ...r, min: isFinite(n) ? n : 0 } : r,
                          ),
                        });
                      }}
                    />
                    %
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </Section>

      <Section title={t.subjectsTitle} hint={t.subjectsHint}>
        <Textarea
          aria-label={t.subjectsAria}
          rows={6}
          className="uppercase"
          placeholder={"ENGLISH\nMATHEMATICS\nBASIC SCIENCE"}
          value={subjDraft}
          onChange={(e) => setSubjDraft(e.target.value)}
          onBlur={commitSubjects}
        />
      </Section>

      <Section title={t.optionsTitle}>
        <div className="space-y-3 text-sm">
          <label className="flex items-start gap-3">
            <Checkbox
              className="mt-0.5"
              checked={set.showHigh}
              onCheckedChange={(v) => patch({ showHigh: v === true })}
            />
            <span>{t.optHigh}</span>
          </label>
          <label className="flex items-start gap-3">
            <Checkbox
              className="mt-0.5"
              checked={set.showBehav}
              onCheckedChange={(v) => patch({ showBehav: v === true })}
            />
            <span>{t.optBehav}</span>
          </label>
          <label className="flex items-start gap-3">
            <Checkbox
              className="mt-0.5"
              checked={set.compact}
              onCheckedChange={(v) => patch({ compact: v === true })}
            />
            <span>{t.optCompact}</span>
          </label>
        </div>
      </Section>

      <div className="flex justify-end">
        <Button size="lg" onClick={onNext}>
          {t.continuePhotos}
        </Button>
      </div>
    </div>
  );
}
