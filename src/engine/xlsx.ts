// Moteur Excel : remplit les modèles .xlsx de l'école sans toucher à leur mise en page.
import type { RatingKey, ScaleRow, Scheme, Settings, Student, Score, Val } from "@/lib/state";

export type TemplateKey = "pre" | "nur" | "b45" | "jhs" | "shs";

export const CFG: Record<
  TemplateKey,
  { rows: number; tot: number; tR: number; next: number; pct: boolean }
> = {
  pre: { rows: 7, tot: 28, tR: 31, next: 46, pct: false },
  nur: { rows: 12, tot: 33, tR: 36, next: 50, pct: false },
  b45: { rows: 11, tot: 32, tR: 35, next: 49, pct: true },
  jhs: { rows: 12, tot: 33, tR: 36, next: 50, pct: true },
  shs: { rows: 16, tot: 37, tR: 40, next: 54, pct: true },
};

export const PSY_ORDER: RatingKey[] = ["drawing", "games", "handwriting"];
export const AFF_ORDER: RatingKey[] = [
  "punctuality",
  "politeness",
  "perseverance",
  "honesty",
  "health",
  "helping",
  "attentiveness",
  "attitude",
];

/** Tant que l'école n'a pas fourni ces modèles, on part d'un autre de ses fichiers
 *  auquel on ajoute des lignes de matières (accord de la directrice). */
export const STRETCH_FROM: Partial<Record<TemplateKey, TemplateKey>> = { jhs: "b45", shs: "b45" };

export function pickTemplate(scheme: Scheme, n: number): TemplateKey {
  if (scheme === "nursery") return n <= 7 ? "pre" : "nur";
  return n <= 11 ? "b45" : n === 12 ? "jhs" : "shs";
}

export function capacityOf(scheme: Scheme): number {
  return scheme === "nursery" ? 12 : 16;
}

export function colNum(s: string): number {
  let n = 0;
  for (const ch of s) n = n * 26 + ch.charCodeAt(0) - 64;
  return n;
}

const NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";

export type CellValue = null | undefined | number | string | { f: string; v: number | string | null };

export class XSheet {
  doc: Document;
  sd: Element;
  rows: Record<number, Element> = {};
  cells: Record<string, Element> = {};
  sst: string[];

  constructor(xml: string, sst: string[]) {
    this.doc = new DOMParser().parseFromString(xml, "application/xml");
    const sd = this.doc.getElementsByTagName("sheetData")[0];
    if (!sd) throw new Error("sheetData introuvable dans le modèle");
    this.sd = sd;
    this.sst = sst;
    for (let r = sd.firstChild; r; r = r.nextSibling) {
      if (r.nodeType !== 1) continue;
      const row = r as Element;
      this.rows[+(row.getAttribute("r") ?? 0)] = row;
      for (let c = row.firstChild; c; c = c.nextSibling) {
        if (c.nodeType !== 1) continue;
        const cell = c as Element;
        const ref = cell.getAttribute("r");
        if (ref) this.cells[ref] = cell;
      }
    }
  }

  cell(ref: string): Element {
    const existing = this.cells[ref];
    if (existing) return existing;
    const m = ref.match(/^([A-Z]+)(\d+)$/);
    if (!m || !m[1] || !m[2]) throw new Error("Référence de cellule invalide : " + ref);
    const rn = +m[2];
    const cn = colNum(m[1]);
    let row = this.rows[rn];
    if (!row) {
      row = this.doc.createElementNS(NS, "row");
      row.setAttribute("r", String(rn));
      let before: Node | null = null;
      for (let r = this.sd.firstChild; r; r = r.nextSibling) {
        if (r.nodeType === 1 && +((r as Element).getAttribute("r") ?? 0) > rn) {
          before = r;
          break;
        }
      }
      this.sd.insertBefore(row, before);
      this.rows[rn] = row;
    }
    const c = this.doc.createElementNS(NS, "c");
    c.setAttribute("r", ref);
    let before: Node | null = null;
    for (let x = row.firstChild; x; x = x.nextSibling) {
      if (
        x.nodeType === 1 &&
        colNum(((x as Element).getAttribute("r") ?? "").replace(/\d+/, "")) > cn
      ) {
        before = x;
        break;
      }
    }
    row.insertBefore(c, before);
    this.cells[ref] = c;
    return c;
  }

  text(ref: string): string {
    const c = this.cells[ref];
    if (!c) return "";
    const t = c.getAttribute("t");
    const v = c.getElementsByTagName("v")[0];
    if (t === "s" && v) return this.sst[+(v.textContent ?? 0)] || "";
    if (t === "inlineStr") {
      const ts = c.getElementsByTagName("t");
      let s = "";
      for (let i = 0; i < ts.length; i++) s += ts[i]?.textContent ?? "";
      return s;
    }
    return v ? (v.textContent ?? "") : "";
  }

  /** val : null|"" → vide ; nombre ; texte (inline string) ; {f: formule, v: valeur en cache} */
  set(ref: string, val: CellValue): void {
    const c = this.cell(ref);
    while (c.firstChild) c.removeChild(c.firstChild);
    c.removeAttribute("t");
    const mk = (n: string, t?: string | number) => {
      const e = this.doc.createElementNS(NS, n);
      if (t !== undefined) e.textContent = String(t);
      return e;
    };
    if (val === null || val === undefined || val === "") return;
    if (typeof val === "number") {
      c.appendChild(mk("v", val));
      return;
    }
    if (typeof val === "string") {
      c.setAttribute("t", "inlineStr");
      const is = mk("is");
      const t = mk("t", val);
      t.setAttribute("xml:space", "preserve");
      is.appendChild(t);
      c.appendChild(is);
      return;
    }
    c.appendChild(mk("f", val.f));
    if (typeof val.v === "number") {
      c.appendChild(mk("v", val.v));
    } else {
      c.setAttribute("t", "str");
      c.appendChild(mk("v", val.v == null ? "" : val.v));
    }
  }

  xml(): string {
    let s = new XMLSerializer().serializeToString(this.doc);
    if (!/^<\?xml/.test(s)) s = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' + s;
    return s;
  }
}

const shiftRef = (ref: string, after: number, k: number): string =>
  ref.replace(/([A-Z]+)(\d+)/g, (_m, col: string, row: string) =>
    col + (+row > after ? +row + k : +row),
  );

/** Ajoute `k` lignes de matières sous la ligne `src` de la feuille : mêmes styles et fusions,
 *  cases vides, tout ce qui est en dessous descend. Les colonnes `sideCols` (légende des
 *  mentions) prennent le style de la ligne `sideRow`, pour rester de simples cases encadrées. */
export function stretchSheet(
  xml: string,
  src: number,
  k: number,
  sideCols: string[] = ["L", "M", "N", "O", "P"],
  sideRow: number = src - 2,
): string {
  if (k <= 0) return xml;
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const sd = doc.getElementsByTagName("sheetData")[0];
  if (!sd) throw new Error("sheetData introuvable dans le modèle");
  const rowEls: Element[] = [];
  for (let r = sd.firstChild; r; r = r.nextSibling) if (r.nodeType === 1) rowEls.push(r as Element);
  const cellsOf = (row: Element): Element[] => {
    const out: Element[] = [];
    for (let c = row.firstChild; c; c = c.nextSibling) if (c.nodeType === 1) out.push(c as Element);
    return out;
  };
  const rowNo = (row: Element) => +(row.getAttribute("r") ?? 0);
  const colOf = (c: Element) => (c.getAttribute("r") ?? "").replace(/\d+/, "");
  const srcRow = rowEls.find((r) => rowNo(r) === src);
  if (!srcRow) throw new Error("Ligne de matière introuvable dans le modèle : " + src);
  const sideStyle: Record<string, string | null> = {};
  const side = rowEls.find((r) => rowNo(r) === sideRow);
  if (side) for (const c of cellsOf(side)) sideStyle[colOf(c)] = c.getAttribute("s");

  // 1. Tout ce qui est sous la ligne source descend de k lignes.
  for (const row of rowEls) {
    const n = rowNo(row);
    if (n <= src) continue;
    row.setAttribute("r", String(n + k));
    for (const c of cellsOf(row)) c.setAttribute("r", colOf(c) + (n + k));
  }
  // 2. Copies vides de la ligne source.
  const hint = srcRow.getAttribute("thickBot");
  srcRow.removeAttribute("thickBot");
  const after = srcRow.nextSibling;
  for (let i = 1; i <= k; i++) {
    const row = srcRow.cloneNode(true) as Element;
    row.setAttribute("r", String(src + i));
    if (i === k && hint !== null) row.setAttribute("thickBot", hint);
    for (const c of cellsOf(row)) {
      const col = colOf(c);
      c.setAttribute("r", col + (src + i));
      while (c.firstChild) c.removeChild(c.firstChild);
      c.removeAttribute("t");
      if (sideCols.includes(col)) {
        const s = sideStyle[col];
        if (s != null) c.setAttribute("s", s);
      }
    }
    sd.insertBefore(row, after);
  }
  // 3. Fusions : celles du dessous descendent, celles de la ligne source sont recopiées.
  const mc = doc.getElementsByTagName("mergeCells")[0];
  if (mc) {
    const merges = Array.from(mc.getElementsByTagName("mergeCell"));
    for (const m of merges) {
      const ref = m.getAttribute("ref") ?? "";
      const rows = (ref.match(/\d+/g) ?? []).map(Number);
      if (rows.length > 0 && rows.every((n) => n === src)) {
        for (let i = 1; i <= k; i++) {
          const copy = m.cloneNode(true) as Element;
          copy.setAttribute("ref", ref.replace(/\d+/g, String(src + i)));
          mc.appendChild(copy);
        }
      } else {
        m.setAttribute("ref", shiftRef(ref, src, k));
      }
    }
    mc.setAttribute("count", String(mc.getElementsByTagName("mergeCell").length));
  }
  const dim = doc.getElementsByTagName("dimension")[0];
  const dimRef = dim?.getAttribute("ref");
  if (dim && dimRef) dim.setAttribute("ref", shiftRef(dimRef, src, k));
  // 4. La feuille allongée doit toujours tenir sur une seule page à l'impression.
  const ws = doc.documentElement;
  let pr = doc.getElementsByTagName("sheetPr")[0];
  if (!pr) {
    pr = doc.createElementNS(NS, "sheetPr");
    ws.insertBefore(pr, ws.firstChild);
  }
  let fit = pr.getElementsByTagName("pageSetUpPr")[0];
  if (!fit) {
    fit = doc.createElementNS(NS, "pageSetUpPr");
    pr.appendChild(fit);
  }
  fit.setAttribute("fitToPage", "1");
  const ps = doc.getElementsByTagName("pageSetup")[0];
  if (ps) {
    ps.setAttribute("fitToWidth", "1");
    ps.setAttribute("fitToHeight", "1");
    ps.removeAttribute("scale");
  }
  let out = new XMLSerializer().serializeToString(doc);
  if (!/^<\?xml/.test(out)) out = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' + out;
  return out;
}

export function parseSST(xml: string): string[] {
  const d = new DOMParser().parseFromString(xml, "application/xml");
  const out: string[] = [];
  const sis = d.getElementsByTagName("si");
  for (let i = 0; i < sis.length; i++) {
    const ts = sis[i]?.getElementsByTagName("t");
    let s = "";
    if (ts) for (let j = 0; j < ts.length; j++) s += ts[j]?.textContent ?? "";
    out.push(s);
  }
  return out;
}

const qz = (s: string) => String(s).replace(/"/g, '""');

export function gradeOf(
  v: number | null | undefined | "",
  T: number,
  scale: ScaleRow[],
): [string, string] {
  if (v === null || v === undefined || v === "") return ["", ""];
  for (const s of scale) if (v >= (s.min * T) / 100 - 1e-9) return [s.code, s.remark];
  const l = scale[scale.length - 1];
  return l ? [l.code, l.remark] : ["", ""];
}

export function gradeFormula(ref: string, T: number, scale: ScaleRow[], idx: 0 | 1): string {
  const key = idx === 0 ? "code" : "remark";
  const last = scale[scale.length - 1];
  let f = `"${qz(last ? last[key] : "")}"`;
  for (let i = scale.length - 2; i >= 0; i--) {
    const s = scale[i];
    if (!s) continue;
    f = `IF(${ref}>=${+((s.min * T) / 100).toFixed(4)},"${qz(s[key])}",${f})`;
  }
  return `IF(${ref}="","",${f})`;
}

export const numOrNull = (v: Val | undefined): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = parseFloat(String(v).replace(",", "."));
  return isFinite(n) ? n : null;
};

export function subjTot(x: Partial<Score> | undefined | null): number | null {
  const a = numOrNull(x?.ca);
  const b = numOrNull(x?.ex);
  return a === null && b === null ? null : (a || 0) + (b || 0);
}

export function studentTotals(st: Pick<Student, "scores">): {
  total: number | null;
  n: number;
  avg: number | null;
} {
  let t = 0;
  let n = 0;
  (st.scores || []).forEach((x) => {
    const v = subjTot(x);
    if (v !== null) {
      t += v;
      n++;
    }
  });
  return { total: n ? t : null, n, avg: n ? t / n : null };
}

export async function makeReport(
  tplBytes: Uint8Array | ArrayBuffer,
  key: TemplateKey,
  set: Settings,
  st: Student,
  high: (number | null)[],
  nPupils: number,
  /** Modèle d'un autre niveau : nombre de lignes de matières à lui ajouter. */
  stretchFrom?: TemplateKey,
): Promise<Uint8Array> {
  const JSZip = (await import("jszip")).default;
  const cfg = CFG[key];
  const T = set.caMax + set.exMax;
  const scale = set.scale;
  const zip = await JSZip.loadAsync(tplBytes);
  const sstFile = zip.file("xl/sharedStrings.xml");
  const sheetFile = zip.file("xl/worksheets/sheet1.xml");
  if (!sheetFile) throw new Error("Le modèle ne contient pas de feuille sheet1.xml");
  const sst = sstFile ? parseSST(await sstFile.async("string")) : [];
  let sheetXml = await sheetFile.async("string");
  const first = 21;
  if (stretchFrom) {
    const base = CFG[stretchFrom];
    sheetXml = stretchSheet(sheetXml, first + base.rows - 1, cfg.rows - base.rows);
  }
  const sh = new XSheet(sheetXml, sst);
  const last = first + cfg.rows - 1;
  const tot = cfg.tot;
  sh.set("A5", set.title);
  sh.set("C6", set.term + " " + set.year + " ACADEMIC SESSION");
  sh.set("A8", "CLASS:  " + set.cls);
  sh.set("D9", st.name);
  sh.set("D13", numOrNull(set.daysOpen));
  sh.set("D14", numOrNull(st.present));
  sh.set("D15", numOrNull(st.absent));
  sh.set("E" + (cfg.tR - 1), nPupils);
  sh.set("A" + cfg.next, "Next Term begins:  " + set.nextTerm);
  if (cfg.pct) {
    sh.set("C20", set.caMax / T);
    sh.set("D20", set.exMax / T);
    sh.set("F20", 1);
    sh.set("H20", 1);
  } else {
    sh.set("C20", set.caMax);
    sh.set("D20", set.exMax);
    sh.set("F20", T);
    sh.set("H20", T);
  }
  // Un bulletin déjà rempli peut servir de modèle : ses lignes de matières masquées réapparaissent.
  for (let r = first; r <= last; r++) sh.rows[r]?.removeAttribute("hidden");
  const subs = set.subjects;
  let sumC = 0;
  let sumD = 0;
  let sumF = 0;
  let sumH = 0;
  const hs: number[] = [];
  for (let i = 0; i < cfg.rows; i++) {
    const r = first + i;
    const subject = subs[i];
    if (i >= subs.length || subject === undefined) {
      for (const c of ["A", "C", "D", "F", "H", "I", "J", "K"]) sh.set(c + r, null);
      continue;
    }
    const x = st.scores?.[i];
    const ca = numOrNull(x?.ca);
    const ex = numOrNull(x?.ex);
    const t = subjTot(x);
    sh.set("A" + r, subject);
    sh.set("C" + r, ca);
    sh.set("D" + r, ex);
    sh.set("F" + r, t === null ? null : T);
    sh.set("H" + r, { f: `IF(AND(C${r}="",D${r}=""),"",SUM(C${r},D${r}))`, v: t === null ? "" : t });
    const hi = high[i];
    sh.set("I" + r, set.showHigh && hi != null ? hi : null);
    const g = gradeOf(t, T, scale);
    sh.set("J" + r, { f: gradeFormula("H" + r, T, scale, 0), v: g[0] });
    sh.set("K" + r, { f: gradeFormula("H" + r, T, scale, 1), v: g[1] });
    if (t !== null) {
      sumC += ca || 0;
      sumD += ex || 0;
      sumF += T;
      sumH += t;
      hs.push(t);
    }
  }
  sh.set("C" + tot, { f: `SUM(C${first}:C${last})`, v: sumC });
  sh.set("D" + tot, { f: `SUM(D${first}:D${last})`, v: sumD });
  sh.set("F" + tot, { f: `SUM(F${first}:F${last})`, v: sumF });
  sh.set("H" + tot, { f: `SUM(C${tot},D${tot})`, v: sumH });
  const avg = hs.length ? sumH / hs.length : null;
  const ag = gradeOf(avg, T, scale);
  sh.set("M9", { f: `IFERROR(AVERAGE(H${first}:H${last}),"")`, v: avg === null ? "" : avg });
  sh.set("M10", { f: gradeFormula("M9", T, scale, 0), v: ag[0] });
  // Légende des mentions : ligne (18..next) dont la colonne L contient le code.
  scale.forEach((s, i) => {
    const prev = i === 0 ? null : (scale[i - 1]?.min ?? null);
    const rng =
      prev === null
        ? `${s.min} - 100`
        : Number.isInteger(prev) && Number.isInteger(s.min)
          ? `${s.min} - ${prev - 1}`
          : `${s.min} - ${prev}`;
    for (let r = 18; r <= cfg.next; r++) {
      if (sh.text("L" + r).trim() === s.code) {
        sh.set("M" + r, s.remark);
        sh.set("O" + r, rng);
        break;
      }
    }
  });
  // Coches psychomoteur + comportement (√)
  const b = cfg.tR;
  for (let k = 1; k <= 8; k++)
    for (const c of ["C", "D", "E", "F", "G", "L", "M", "N", "O", "P"])
      if (sh.cells[c + (b + k)]) sh.set(c + (b + k), null);
  if (set.showBehav) {
    PSY_ORDER.forEach((k2, i) => {
      const v = numOrNull(st.r?.[k2]);
      const col = v !== null && v >= 1 && v <= 5 ? "CDEFG"[5 - v] : undefined;
      if (col) sh.set(col + (b + 3 + 2 * i), "\u221A");
    });
    AFF_ORDER.forEach((k2, i) => {
      const v = numOrNull(st.r?.[k2]);
      const col = v !== null && v >= 1 && v <= 5 ? "LMNOP"[5 - v] : undefined;
      if (col) sh.set(col + (b + 1 + i), "\u221A");
    });
  }
  zip.file("xl/worksheets/sheet1.xml", sh.xml());
  await dropCalcChain(zip);
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}

/** Retire la liste de calcul d'Excel : elle cite des formules que le remplissage a effacées,
 *  et Excel proposerait sinon de « réparer » le fichier à l'ouverture. Excel la recrée seul. */
async function dropCalcChain(zip: import("jszip")): Promise<void> {
  if (!zip.file("xl/calcChain.xml")) return;
  zip.remove("xl/calcChain.xml");
  const strip = async (path: string, re: RegExp) => {
    const f = zip.file(path);
    if (f) zip.file(path, (await f.async("string")).replace(re, ""));
  };
  await strip("[Content_Types].xml", /<Override[^>]*calcChain[^>]*\/>/g);
  await strip("xl/_rels/workbook.xml.rels", /<Relationship[^>]*calcChain[^>]*\/>/g);
}

export function studentView(
  s: Settings,
  st: Student,
  high: (number | null)[],
): { key: TemplateKey; set2: Settings; st2: Student; high2: (number | null)[] } {
  if (s.compact !== false) {
    const idx: number[] = [];
    s.subjects.forEach((_, j) => {
      if (subjTot(st.scores[j]) !== null) idx.push(j);
    });
    return {
      key: pickTemplate(s.scheme, idx.length),
      set2: { ...s, subjects: idx.map((j) => s.subjects[j] ?? "") },
      st2: { ...st, scores: idx.map((j) => st.scores[j] ?? { ca: null, ex: null, wt: null }) },
      high2: idx.map((j) => high[j] ?? null),
    };
  }
  return { key: pickTemplate(s.scheme, s.subjects.length), set2: s, st2: st, high2: high };
}

export function reportFileName(cls: string, n: number, name: string): string {
  return `Report Card ${cls} - ${n} ${name}`.replace(/[^A-Za-z0-9 ._-]/g, "") + ".xlsx";
}

export class TemplateMissingError extends Error {
  key: TemplateKey;
  constructor(key: TemplateKey) {
    super(`Modèle manquant : ${key}.xlsx`);
    this.name = "TemplateMissingError";
    this.key = key;
  }
}

export async function fetchTemplate(key: TemplateKey): Promise<Uint8Array> {
  let res: Response;
  try {
    res = await fetch(`/templates/${key}.xlsx`, { cache: "no-cache" });
  } catch {
    throw new TemplateMissingError(key);
  }
  if (!res.ok) throw new TemplateMissingError(key);
  const bytes = new Uint8Array(await res.arrayBuffer());
  // Un vrai .xlsx est une archive ZIP : elle commence par "PK".
  if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) throw new TemplateMissingError(key);
  return bytes;
}

export interface ReportFile {
  student: Student;
  fileName: string;
  data: Uint8Array;
  total: number | null;
  avg: number | null;
  grade: string;
}

export async function buildAll(
  settings: Settings,
  students: Student[],
  loadTemplate: (key: TemplateKey) => Promise<Uint8Array> = fetchTemplate,
): Promise<ReportFile[]> {
  const cap = capacityOf(settings.scheme);
  const s: Settings = { ...settings, subjects: settings.subjects.slice(0, cap) };
  const n = s.subjects.length;
  const list = students
    .map((st) => ({ ...st, scores: st.scores.slice(0, n) }))
    .filter((st) => st.name.trim() !== "" && studentTotals(st).n > 0);
  const high: (number | null)[] = s.subjects.map((_, j) => {
    let m: number | null = null;
    for (const st of list) {
      const v = subjTot(st.scores[j]);
      if (v !== null && (m === null || v > m)) m = v;
    }
    return m;
  });
  const cache = new Map<TemplateKey, { bytes: Uint8Array; from?: TemplateKey }>();
  const load = async (key: TemplateKey): Promise<{ bytes: Uint8Array; from?: TemplateKey }> => {
    try {
      return { bytes: await loadTemplate(key) };
    } catch (e) {
      const from = STRETCH_FROM[key];
      if (!(e instanceof TemplateMissingError) || !from) throw e;
      return { bytes: await loadTemplate(from), from };
    }
  };
  const T = s.caMax + s.exMax;
  const out: ReportFile[] = [];
  for (let i = 0; i < list.length; i++) {
    const st = list[i];
    if (!st) continue;
    const view = studentView(s, st, high);
    let tpl = cache.get(view.key);
    if (!tpl) {
      tpl = await load(view.key);
      cache.set(view.key, tpl);
    }
    const data = await makeReport(
      tpl.bytes,
      view.key,
      view.set2,
      view.st2,
      view.high2,
      list.length,
      tpl.from,
    );
    const tt = studentTotals(st);
    const g = gradeOf(tt.avg, T, s.scale);
    out.push({
      student: st,
      fileName: reportFileName(s.cls, i + 1, st.name),
      data,
      total: tt.total,
      avg: tt.avg,
      grade: (g[0] + " " + g[1]).trim(),
    });
  }
  return out;
}

export async function zipReports(files: ReportFile[]): Promise<Blob> {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  for (const f of files) zip.file(f.fileName, f.data);
  return zip.generateAsync({ type: "blob", compression: "DEFLATE" });
}
