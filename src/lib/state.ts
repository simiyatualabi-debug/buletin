// État de l'application (paramètres + élèves) et règles métier pures.
import { rosterFor } from "@/data/roster";
import { numOrNull, studentTotals } from "@/engine/xlsx";
import { bestMatch } from "@/lib/match";
import type { BehavData, SheetData } from "@/lib/read-sheet.types";

export type Val = number | string | null;
export interface Score {
  ca: Val;
  ex: Val;
  wt: Val;
}
export const RATING_KEYS = [
  "drawing",
  "games",
  "handwriting",
  "punctuality",
  "politeness",
  "perseverance",
  "honesty",
  "health",
  "helping",
  "attentiveness",
  "attitude",
] as const;
export type RatingKey = (typeof RATING_KEYS)[number];

export interface Student {
  name: string;
  scores: Score[];
  present: Val;
  absent: Val;
  r: Partial<Record<RatingKey, Val>>;
}
export interface ScaleRow {
  min: number;
  code: string;
  remark: string;
}
export type Scheme = "waec" | "nursery";
export interface Settings {
  cls: string;
  term: string;
  year: string;
  title: string;
  titleAuto: boolean;
  scheme: Scheme;
  scale: ScaleRow[];
  caMax: number;
  exMax: number;
  layout: "2" | "3";
  subjects: string[];
  daysOpen: Val;
  nextTerm: string;
  showHigh: boolean;
  showBehav: boolean;
  compact: boolean;
}
export interface AppState {
  step: number;
  settings: Settings;
  students: Student[];
}

const RAW_SCALES: Record<Scheme, [number, string, string][]> = {
  waec: [
    [80, "A1", "Distinction"],
    [70, "B2", "Distinction"],
    [65, "B3", "Distinction"],
    [60, "C4", "Credit"],
    [55, "C5", "Credit"],
    [50, "C6", "Credit"],
    [45, "D7", "Pass"],
    [40, "E8", "Pass"],
    [0, "F9", "Fail"],
  ],
  nursery: [
    [88, "A1", "Excellent"],
    [75, "B+", "Very Good"],
    [63, "B", "Good"],
    [50, "B-", "Fair"],
    [25, "C", "Satisfactory"],
    [0, "D", "Weak"],
  ],
};
export const scaleFor = (scheme: Scheme): ScaleRow[] =>
  RAW_SCALES[scheme].map(([min, code, remark]) => ({ min, code, remark }));

export const STORAGE_KEY = "bulletins_v2";

export function defaultState(): AppState {
  return {
    step: 1,
    settings: {
      cls: "JSS 2",
      term: "SECOND TERM",
      year: "2026/2027",
      title: "JUNIOR SECONDARY SCHOOL  EXAMINATION REPORT CARD",
      titleAuto: true,
      scheme: "waec",
      scale: scaleFor("waec"),
      caMax: 30,
      exMax: 70,
      layout: "2",
      subjects: [],
      daysOpen: 116,
      nextTerm: "11-01-2027",
      showHigh: true,
      showBehav: true,
      compact: true,
    },
    students: [],
  };
}

export function loadState(): AppState {
  const d = defaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return d;
    const p = JSON.parse(raw) as Partial<AppState> | null;
    if (!p || typeof p !== "object") return d;
    const settings = { ...d.settings, ...(p.settings ?? {}) };
    if (!Array.isArray(settings.scale) || settings.scale.length === 0)
      settings.scale = scaleFor(settings.scheme);
    if (!Array.isArray(settings.subjects)) settings.subjects = [];
    const students = Array.isArray(p.students)
      ? p.students.map((s) => ({
          ...newStudent(String(s?.name ?? "")),
          ...s,
          r: { ...(s?.r ?? {}) },
        }))
      : [];
    const step = typeof p.step === "number" && p.step >= 1 && p.step <= 4 ? p.step : 1;
    return { step, settings, students };
  } catch {
    return d;
  }
}

export function saveState(s: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    /* stockage plein ou indisponible */
  }
}

export const emptyScore = (): Score => ({ ca: null, ex: null, wt: null });
export const newStudent = (name = ""): Student => ({
  name,
  scores: [],
  present: null,
  absent: null,
  r: {},
});

export function guessFromClass(cls: string): { title: string; scheme: Scheme } | null {
  const c = cls.toLowerCase();
  if (c.includes("pre") && c.includes("nurs"))
    return { title: "PRE-NURSERY  EXAMINATION REPORT CARD", scheme: "nursery" };
  if (c.includes("nurs")) return { title: "NURSERY  EXAMINATION REPORT CARD", scheme: "nursery" };
  if (/basic|primary/.test(c))
    return { title: "PRIMARY SCHOOL  EXAMINATION REPORT CARD", scheme: "waec" };
  if (/jss|junior/.test(c))
    return { title: "JUNIOR SECONDARY SCHOOL  EXAMINATION REPORT CARD", scheme: "waec" };
  if (/ss|sss|shs|senior/.test(c))
    return { title: "SENIOR SECONDARY SCHOOL  EXAMINATION REPORT CARD", scheme: "waec" };
  return null;
}

/** Barème du Primary (Basic 1 à 5) : différent de celui du Secondary. */
export const PRIMARY_MAX = { caMax: 40, exMax: 60 };

export function classDefaults(cls: string): { caMax: number; exMax: number } | null {
  const c = cls.toLowerCase();
  if (c.includes("nurs")) return { caMax: 40, exMax: 60 };
  if (/basic|primary/.test(c)) return { ...PRIMARY_MAX };
  if (!/basic|primary/.test(c) && /jss|junior|ss|shs|senior/.test(c))
    return { caMax: 30, exMax: 70 };
  return null;
}

export function setClass(s: AppState, cls: string): AppState {
  const set: Settings = { ...s.settings, cls };
  const g = guessFromClass(cls);
  if (g) {
    if (set.titleAuto) set.title = g.title;
    if (g.scheme !== set.scheme) {
      set.scheme = g.scheme;
      set.scale = scaleFor(g.scheme);
    }
  }
  const d = classDefaults(cls);
  if (d) {
    set.caMax = d.caMax;
    set.exMax = d.exMax;
  }
  return { ...s, settings: set };
}

export function setScheme(s: AppState, scheme: Scheme): AppState {
  if (scheme === s.settings.scheme) return s;
  return { ...s, settings: { ...s.settings, scheme, scale: scaleFor(scheme) } };
}

export const hasScore = (st: Student): boolean => studentTotals(st).n > 0;
const sameName = (a: string, b: string) => a.trim().toUpperCase() === b.trim().toUpperCase();
const sameClass = (a: string, b: string) =>
  a.trim().toUpperCase().replace(/\s+/g, " ") === b.trim().toUpperCase().replace(/\s+/g, " ");

/** Choix d'un élève dans la liste de l'école : règle la classe et l'ajoute. */
export function pickStudent(s: AppState, name: string, cls: string): AppState {
  let next = s;
  if (!sameClass(cls, s.settings.cls)) {
    next = setClass(s, cls);
    if (!s.students.some(hasScore)) next = { ...next, students: [] };
  }
  if (next.students.some((st) => sameName(st.name, name))) return next;
  return { ...next, students: [...next.students, newStudent(name)] };
}

/** Change de classe : si aucune note n'est saisie, la liste des élèves de l'ancienne classe est vidée. */
export function changeClass(s: AppState, cls: string): AppState {
  const next = setClass(s, cls);
  if (sameClass(cls, s.settings.cls) || s.students.some(hasScore)) return next;
  return { ...next, students: [] };
}

/** Élèves qui ont des notes mais ne font pas partie de la classe choisie (autre classe, lecture d'une autre feuille). */
export function outsidersWithScores(s: AppState): string[] {
  const roster = rosterFor(s.settings.cls);
  return s.students
    .filter((st) => hasScore(st) && !roster.some((n) => sameName(n, st.name)))
    .map((st) => st.name);
}

/**
 * Remet la liste sur la seule classe choisie : les élèves de cette classe (avec leurs notes
 * s'ils en ont déjà) et rien d'autre. Les élèves d'une autre classe sont retirés ;
 * l'écran demande confirmation avant si certains avaient des notes.
 */
export function loadClass(s: AppState): AppState {
  const roster = rosterFor(s.settings.cls);
  const students = roster.map(
    (n) => s.students.find((st) => sameName(st.name, n)) ?? newStudent(n),
  );
  return { ...s, students };
}

/** Enregistre la liste officielle : garde les notes des élèves déjà présents. */
export function saveOfficialList(s: AppState, names: string[]): AppState {
  const clean = names.map((n) => n.trim()).filter(Boolean);
  const used = new Set<Student>();
  const list = clean.map((n) => {
    const ex = s.students.find((st) => !used.has(st) && sameName(st.name, n));
    if (ex) {
      used.add(ex);
      return { ...ex, name: n };
    }
    return newStudent(n);
  });
  const kept = s.students.filter((st) => !used.has(st) && hasScore(st));
  return { ...s, students: [...list, ...kept] };
}

export function addSubject(s: AppState, name: string): AppState {
  return { ...s, settings: { ...s.settings, subjects: [...s.settings.subjects, name] } };
}

export function removeSubject(s: AppState, j: number): AppState {
  return {
    ...s,
    settings: { ...s.settings, subjects: s.settings.subjects.filter((_, i) => i !== j) },
    students: s.students.map((st) => ({ ...st, scores: st.scores.filter((_, i) => i !== j) })),
  };
}

export function setScore(
  s: AppState,
  i: number,
  j: number,
  field: "ca" | "ex",
  v: string,
): AppState {
  return {
    ...s,
    students: s.students.map((st, k) => {
      if (k !== i) return st;
      const scores = [...st.scores];
      while (scores.length <= j) scores.push(emptyScore());
      scores[j] = { ...(scores[j] ?? emptyScore()), [field]: v === "" ? null : v };
      return { ...st, scores };
    }),
  };
}

export function fillFives(s: AppState): AppState {
  return {
    ...s,
    students: s.students.map((st) => {
      const r = { ...st.r };
      for (const k of RATING_KEYS) if (numOrNull(r[k]) === null) r[k] = 5;
      return { ...st, r };
    }),
  };
}

function normTerm(t: string): string {
  const u = t.trim().toUpperCase();
  return /TERM/.test(u) ? u : u + " TERM";
}

export interface ApplyResult {
  state: AppState;
  matched: number;
  added: number;
}

/** Applique le résultat de la lecture de la feuille de notes. */
export function applySheet(s0: AppState, data: SheetData): ApplyResult {
  let s = s0;
  if (s.students.length === 0 && rosterFor(s.settings.cls).length > 0) s = loadClass(s);
  if (s.settings.subjects.length === 0 && data.subjects.length > 0) {
    s = {
      ...s,
      settings: { ...s.settings, subjects: data.subjects.map((x) => x.trim().toUpperCase()) },
    };
  }
  if (data.class && data.class.trim()) s = setClass(s, data.class.trim().toUpperCase());
  const set = { ...s.settings };
  if (data.term && data.term.trim()) set.term = normTerm(data.term);
  if (data.year && data.year.trim()) set.year = data.year.trim();
  const students = s.students.map((st) => ({ ...st }));
  const taken = new Set<number>();
  let matched = 0;
  let added = 0;
  for (const row of data.students) {
    const name = row.name.trim();
    if (!name) continue;
    const scores: Score[] = row.scores.map((x) => ({ ca: x.ca, ex: x.exam, wt: x.total }));
    const idx = bestMatch(
      name,
      students.map((st) => st.name),
      taken,
    );
    const target = idx >= 0 ? students[idx] : undefined;
    if (target) {
      taken.add(idx);
      target.scores = scores;
      matched++;
    } else {
      students.push({ ...newStudent(name.toUpperCase()), scores });
      taken.add(students.length - 1);
      added++;
    }
  }
  return { state: { ...s, settings: set, students }, matched, added };
}

const rating = (v: number | null | undefined): Val =>
  typeof v === "number" && v >= 1 && v <= 5 ? Math.round(v) : null;

/** Applique le résultat de la lecture présence & comportement. */
export function applyBehav(s: AppState, data: BehavData): ApplyResult {
  const students = s.students.map((st) => ({ ...st }));
  const taken = new Set<number>();
  let matched = 0;
  let added = 0;
  for (const row of data.students) {
    const name = row.name.trim();
    if (!name) continue;
    let idx = bestMatch(
      name,
      students.map((st) => st.name),
      taken,
    );
    if (idx < 0) {
      students.push(newStudent(name.toUpperCase()));
      idx = students.length - 1;
      added++;
    } else matched++;
    taken.add(idx);
    const st = students[idx];
    if (!st) continue;
    if (row.present !== null) st.present = row.present;
    if (row.absent !== null) st.absent = row.absent;
    const r = { ...st.r };
    for (const k of RATING_KEYS) {
      const v = rating(row.ratings[k]);
      if (v !== null) r[k] = v;
    }
    st.r = r;
  }
  return { state: { ...s, students }, matched, added };
}
