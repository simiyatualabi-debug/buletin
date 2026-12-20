import { readFile } from "node:fs/promises";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import {
  buildAll,
  gradeFormula,
  gradeOf,
  parseSST,
  pickTemplate,
  reportFileName,
  subjTot,
  TemplateMissingError,
  XSheet,
  type TemplateKey,
} from "@/engine/xlsx";
import { DICTS, LANG_KEY, loadLang, saveLang } from "@/i18n";
import { bestMatch } from "@/lib/match";
import { READ_ERROR_MESSAGES } from "@/lib/read-sheet.types";
import {
  applySheet,
  classDefaults,
  defaultState,
  guessFromClass,
  newStudent,
  pickStudent,
  scaleFor,
  setClass,
} from "@/lib/state";

describe("mentions", () => {
  it("WAEC sur 100", () => {
    const s = scaleFor("waec");
    expect(gradeOf(80, 100, s)).toEqual(["A1", "Distinction"]);
    expect(gradeOf(79, 100, s)).toEqual(["B2", "Distinction"]);
    expect(gradeOf(50, 100, s)).toEqual(["C6", "Credit"]);
    expect(gradeOf(39, 100, s)).toEqual(["F9", "Fail"]);
    expect(gradeOf(null, 100, s)).toEqual(["", ""]);
  });
  it("maternelle", () => {
    const s = scaleFor("nursery");
    expect(gradeOf(88, 100, s)).toEqual(["A1", "Excellent"]);
    expect(gradeOf(63, 100, s)).toEqual(["B", "Good"]);
    expect(gradeOf(10, 100, s)).toEqual(["D", "Weak"]);
  });
  it("formule Excel", () => {
    const f = gradeFormula("H21", 100, scaleFor("nursery"), 0);
    expect(f).toBe(
      'IF(H21="","",IF(H21>=88,"A1",IF(H21>=75,"B+",IF(H21>=63,"B",IF(H21>=50,"B-",IF(H21>=25,"C","D"))))))',
    );
  });
});

describe("classe", () => {
  it("titre et type de mentions", () => {
    expect(guessFromClass("PRE-NURSERY")).toEqual({
      title: "PRE-NURSERY  EXAMINATION REPORT CARD",
      scheme: "nursery",
    });
    expect(guessFromClass("NURSERY 2")?.title).toBe("NURSERY  EXAMINATION REPORT CARD");
    expect(guessFromClass("BASIC 4")?.title).toBe("PRIMARY SCHOOL  EXAMINATION REPORT CARD");
    expect(guessFromClass("JSS 1")?.title).toBe("JUNIOR SECONDARY SCHOOL  EXAMINATION REPORT CARD");
    expect(guessFromClass("SS 3")?.title).toBe("SENIOR SECONDARY SCHOOL  EXAMINATION REPORT CARD");
  });
  it("barème par défaut", () => {
    expect(classDefaults("NURSERY 1")).toEqual({ caMax: 40, exMax: 60 });
    expect(classDefaults("SS 2")).toEqual({ caMax: 30, exMax: 70 });
    expect(classDefaults("BASIC 2")).toEqual({ caMax: 40, exMax: 60 });
  });
  it("changer de classe remet le barème quand le type change", () => {
    const s = setClass(defaultState(), "NURSERY 1");
    expect(s.settings.scheme).toBe("nursery");
    expect(s.settings.scale[1]?.code).toBe("B+");
    expect(s.settings.caMax).toBe(40);
  });
  it("choisir un élève d'une autre classe vide la liste s'il n'y a pas de notes", () => {
    let s = pickStudent(defaultState(), "ALABI JOSHUA", "JSS 2");
    s = pickStudent(s, "ALABI DAVID", "SS 3");
    expect(s.settings.cls).toBe("SS 3");
    expect(s.students.map((x) => x.name)).toEqual(["ALABI DAVID"]);
  });
});

describe("modèle et fichiers", () => {
  it("choix du modèle", () => {
    expect(pickTemplate("nursery", 7)).toBe("pre");
    expect(pickTemplate("nursery", 8)).toBe("nur");
    expect(pickTemplate("waec", 11)).toBe("b45");
    expect(pickTemplate("waec", 12)).toBe("jhs");
    expect(pickTemplate("waec", 13)).toBe("shs");
  });
  it("nom de fichier", () => {
    expect(reportFileName("JSS 2", 3, "RAHAMAN FARIDA . O/é")).toBe(
      "Report Card JSS 2 - 3 RAHAMAN FARIDA . O.xlsx",
    );
  });
  it("total par matière", () => {
    expect(subjTot({ ca: "12,5", ex: 40 })).toBe(52.5);
    expect(subjTot({ ca: null, ex: "" })).toBeNull();
  });
});

describe("rapprochement des noms", () => {
  const names = ["ALABI JOSHUA", "BOTILU ESTHER", "OYEDOKUN GOOGLUCK"];
  it("tolère les fautes", () => {
    expect(bestMatch("Botilu Esther", names)).toBe(1);
    expect(bestMatch("Oyedokan Goodluck", names)).toBe(2);
    expect(bestMatch("Joshua Alabi", names)).toBe(0);
    expect(bestMatch("Zainab Lawal", names)).toBe(-1);
  });
  it("lecture : reconnus et nouveaux", () => {
    const r = applySheet(defaultState(), {
      class: null,
      term: "first",
      year: null,
      subjects: ["english", "maths"],
      students: [
        { name: "Alabi Joshua", scores: [{ ca: 20, exam: 50, total: 71 }, { ca: null, exam: null, total: null }] },
        { name: "Inconnu Total", scores: [] },
      ],
    });
    expect(r.matched).toBe(1);
    expect(r.added).toBe(1);
    expect(r.state.settings.term).toBe("FIRST TERM");
    expect(r.state.settings.subjects).toEqual(["ENGLISH", "MATHS"]);
    expect(r.state.students).toHaveLength(26);
    const j = r.state.students.find((s) => s.name === "ALABI JOSHUA");
    expect(j?.scores[0]).toEqual({ ca: 20, ex: 50, wt: 71 });
  });
});

// Petit classeur de test (pas un modèle de l'école) pour vérifier le remplissage.
async function fakeTemplate(): Promise<Uint8Array> {
  const zip = new JSZip();
  zip.file(
    "xl/sharedStrings.xml",
    '<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><si><t>A1</t></si></sst>',
  );
  zip.file(
    "xl/worksheets/sheet1.xml",
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' +
      '<row r="19"><c r="L19" t="s" s="4"><v>0</v></c></row>' +
      '<row r="21"><c r="A21" s="7"><v>1</v></c></row></sheetData></worksheet>',
  );
  return zip.generateAsync({ type: "uint8array" });
}

describe("remplissage Excel", () => {
  it("écrit les notes en gardant les styles", async () => {
    const st = defaultState();
    st.settings.subjects = ["ENGLISH", "MATHS"];
    st.students = [
      { ...newStudent("ALABI JOSHUA"), scores: [{ ca: 20, ex: 60, wt: null }, { ca: 10, ex: 30, wt: null }], r: { drawing: 5 } },
      { ...newStudent("BOTILU ESTHER"), scores: [{ ca: 25, ex: 65, wt: null }] },
      newStudent("SANS NOTE"),
    ];
    const keys: TemplateKey[] = [];
    const tpl = await fakeTemplate();
    const files = await buildAll(st.settings, st.students, async (k) => {
      keys.push(k);
      return tpl;
    });
    expect(files.map((f) => f.fileName)).toEqual([
      "Report Card JSS 2 - 1 ALABI JOSHUA.xlsx",
      "Report Card JSS 2 - 2 BOTILU ESTHER.xlsx",
    ]);
    expect(keys).toEqual(["b45"]);
    expect(files[0]?.total).toBe(120);
    expect(files[0]?.avg).toBe(60);
    expect(files[0]?.grade).toBe("C4 Credit");
    const first = files[0];
    if (!first) throw new Error("no file");
    const zip = await JSZip.loadAsync(first.data);
    const sh = new XSheet(
      await zip.file("xl/worksheets/sheet1.xml")!.async("string"),
      parseSST(await zip.file("xl/sharedStrings.xml")!.async("string")),
    );
    expect(sh.text("D9")).toBe("ALABI JOSHUA");
    expect(sh.text("A21")).toBe("ENGLISH");
    expect(sh.cells["A21"]?.getAttribute("s")).toBe("7");
    expect(sh.text("C21")).toBe("20");
    expect(sh.text("H21")).toBe("80");
    expect(sh.text("I21")).toBe("90");
    expect(sh.text("J21")).toBe("A1");
    expect(sh.text("H32")).toBe("120");
    expect(sh.text("E34")).toBe("2");
    expect(sh.text("M19")).toBe("Distinction");
    expect(sh.text("O19")).toBe("80 - 100");
    expect(sh.text("C38")).toBe("\u221A");
  });
});

describe("12 à 16 matières : modèle Primary allongé", () => {
  const SUBJ = Array.from({ length: 16 }, (_, i) => "SUBJECT " + (i + 1));
  const run = async (n: number) => {
    const st = setClass(defaultState(), "SS 2");
    st.settings.subjects = SUBJ.slice(0, n);
    st.students = [
      { ...newStudent("ODERINDE ANA"), scores: SUBJ.slice(0, n).map(() => ({ ca: 20, ex: 50, wt: null })), r: { drawing: 5, punctuality: 4 } },
    ];
    const asked: TemplateKey[] = [];
    const [f] = await buildAll(st.settings, st.students, async (k) => {
      asked.push(k);
      if (k !== "b45") throw new TemplateMissingError(k);
      return new Uint8Array(await readFile("public/templates/b45.xlsx"));
    });
    if (!f) throw new Error("no file");
    const zip = await JSZip.loadAsync(f.data);
    const xml = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
    const sh = new XSheet(xml, parseSST(await zip.file("xl/sharedStrings.xml")!.async("string")));
    return { asked, xml, sh, f };
  };

  it("12 matières : une ligne ajoutée, tout le bas descend d'une ligne", async () => {
    const { asked, xml, sh, f } = await run(12);
    expect(asked).toEqual(["jhs", "b45"]);
    expect(sh.text("A32")).toBe("SUBJECT 12");
    expect(sh.text("H32")).toBe("70");
    expect(sh.text("A33").trim()).toBe("TOTAL SCORE");
    expect(sh.text("H33")).toBe("840");
    expect(sh.cells["C33"]?.getElementsByTagName("f")[0]?.textContent).toBe("SUM(C21:C32)");
    expect(sh.text("E35")).toBe("1");
    expect(sh.text("A50")).toBe("Next Term begins:  " + defaultState().settings.nextTerm);
    expect(sh.cells["A32"]?.getAttribute("s")).toBe(sh.cells["A31"]?.getAttribute("s"));
    expect(sh.cells["M32"]?.getAttribute("s")).toBe(sh.cells["M29"]?.getAttribute("s"));
    expect(sh.text("L31")).toBe("F9");
    expect(sh.text("L32")).toBe("");
    expect(sh.text("L33")).toBe("X");
    for (const m of ["A32:B32", "D32:E32", "F32:G32", "A33:B33", "K49:P53"])
      expect(xml).toContain(`<mergeCell ref="${m}"/>`);
    expect(xml).not.toContain('<mergeCell ref="K48:P52"/>');
    expect(sh.text("C39")).toBe("\u221A");
    expect(sh.text("M37")).toBe("\u221A");
    expect(f.grade).toBe("B2 Distinction");
  });

  it("16 matières : cinq lignes ajoutées", async () => {
    const { asked, xml, sh } = await run(16);
    expect(asked).toEqual(["shs", "b45"]);
    expect(sh.text("A36")).toBe("SUBJECT 16");
    expect(sh.text("A37").trim()).toBe("TOTAL SCORE");
    expect(sh.text("H37")).toBe("1120");
    expect(sh.text("A54")).toContain("Next Term begins:");
    const rows = [...xml.matchAll(/<row r="(\d+)"/g)].map((m) => +(m[1] ?? 0));
    expect(rows).toEqual(Array.from({ length: 57 }, (_, i) => i + 1));
    const refs = [...xml.matchAll(/<mergeCell ref="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(refs).size).toBe(refs.length);
    expect(refs).toHaveLength(164 + 5 * 5);
    expect(xml).toContain('fitToPage="1"');
  });

  it("le vrai modèle de l'école est utilisé dès qu'il existe", async () => {
    const st = setClass(defaultState(), "SS 2");
    st.settings.subjects = SUBJ.slice(0, 12);
    st.students = [{ ...newStudent("ODERINDE ANA"), scores: SUBJ.slice(0, 12).map(() => ({ ca: 20, ex: 50, wt: null })) }];
    const asked: TemplateKey[] = [];
    const tpl = await fakeTemplate();
    const [f] = await buildAll(st.settings, st.students, async (k) => {
      asked.push(k);
      return tpl;
    });
    expect(asked).toEqual(["jhs"]);
    const zip = await JSZip.loadAsync(f!.data);
    expect(await zip.file("xl/worksheets/sheet1.xml")!.async("string")).not.toContain("fitToPage");
  });
});

describe("vrais modèles de l'école", () => {
  const load = async (k: TemplateKey) => new Uint8Array(await readFile(`public/templates/${k}.xlsx`));
  const open = async (data: Uint8Array) => {
    const zip = await JSZip.loadAsync(data);
    const sst = zip.file("xl/sharedStrings.xml");
    const xml = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
    return { zip, xml, sh: new XSheet(xml, sst ? parseSST(await sst.async("string")) : []) };
  };

  it("Primary : 11 lignes, sans liste de calcul ni formule partagée", async () => {
    const st = setClass(defaultState(), "BASIC 4");
    st.settings.subjects = ["ENGLISH", "MATHS", "FRENCH"];
    st.students = [
      { ...newStudent("ODEDEJI JOY"), scores: [{ ca: 25, ex: 60, wt: null }, { ca: 10, ex: 30, wt: null }, { ca: null, ex: null, wt: null }] },
    ];
    const [f] = await buildAll(st.settings, st.students, load);
    if (!f) throw new Error("no file");
    const { zip, xml, sh } = await open(f.data);
    expect(zip.file("xl/calcChain.xml")).toBeNull();
    expect(await zip.file("[Content_Types].xml")!.async("string")).not.toContain("calcChain");
    expect(await zip.file("xl/_rels/workbook.xml.rels")!.async("string")).not.toContain("calcChain");
    expect(xml).not.toContain('t="shared"');
    expect(zip.file("xl/media/image1.jpeg")).not.toBeNull();
    expect(sh.text("A5")).toBe("PRIMARY SCHOOL  EXAMINATION REPORT CARD");
    expect(sh.text("D9")).toBe("ODEDEJI JOY");
    expect(sh.text("A22")).toBe("MATHS");
    expect(sh.text("A23")).toBe("");
    expect(sh.text("H21")).toBe("85");
    expect(sh.text("J21")).toBe("A1");
    expect(sh.text("H32")).toBe("125");
    expect(sh.text("A49")).toBe("Next Term begins:  11-01-2027");
  });

  it("Nursery : la ligne masquée du fichier reçu redevient visible", async () => {
    const st = setClass(defaultState(), "NURSERY 3");
    st.settings.subjects = Array.from({ length: 9 }, (_, i) => `SUBJECT ${i + 1}`);
    st.students = [
      { ...newStudent("ADEOLU JOHNSON"), scores: st.settings.subjects.map(() => ({ ca: 30, ex: 50, wt: null })) },
    ];
    const [f] = await buildAll(st.settings, st.students, load);
    if (!f) throw new Error("no file");
    const { sh } = await open(f.data);
    expect(sh.rows[28]?.hasAttribute("hidden")).toBe(false);
    expect(sh.text("A28")).toBe("SUBJECT 8");
    expect(sh.text("A30")).toBe("");
    expect(sh.text("C30")).toBe("");
    expect(sh.text("J21")).toBe("B+");
    expect(sh.text("L37")).toBe("");
    expect(sh.text("E35")).toBe("1");
  });

  it("Pre-Nursery : jusqu'à 7 matières", async () => {
    const st = setClass(defaultState(), "PRE-NURSERY");
    st.settings.subjects = ["ENGLISH", "POEM"];
    st.students = [{ ...newStudent("OKEKE JOSHUA"), scores: [{ ca: 35, ex: 55, wt: null }, { ca: 20, ex: 30, wt: null }] }];
    const [f] = await buildAll(st.settings, st.students, load);
    if (!f) throw new Error("no file");
    const { sh } = await open(f.data);
    expect(sh.text("A5")).toBe("PRE-NURSERY  EXAMINATION REPORT CARD");
    expect(sh.text("K21")).toBe("Excellent");
    expect(sh.text("M25")).toBe("Good");
    expect(sh.text("O21")).toBe("88 - 100");
    expect(sh.text("H28")).toBe("140");
  });
});

describe("barème du Primary", () => {
  it("diffère du Secondary", () => {
    expect(classDefaults("BASIC 4")).toEqual({ caMax: 40, exMax: 60 });
    expect(classDefaults("JSS 2")).toEqual({ caMax: 30, exMax: 70 });
    expect(classDefaults("SS 1")).toEqual({ caMax: 30, exMax: 70 });
  });
  it("s'applique quand on passe d'une classe du Secondary à une classe Basic", () => {
    const s = setClass(defaultState(), "BASIC 3");
    expect(s.settings.caMax).toBe(40);
    expect(s.settings.exMax).toBe(60);
  });
});

describe("langue de l'interface", () => {
  it("est le français par défaut et se garde sous bulletins_lang", () => {
    localStorage.removeItem(LANG_KEY);
    expect(LANG_KEY).toBe("bulletins_lang");
    expect(loadLang()).toBe("fr");
    saveLang("en");
    expect(localStorage.getItem("bulletins_lang")).toBe("en");
    expect(loadLang()).toBe("en");
    localStorage.removeItem(LANG_KEY);
  });
  it("traduit le message de fin de lecture et les erreurs de lecture", () => {
    expect(DICTS.en.readDone(3, 1)).toBe(
      "Reading finished: 3 recognised, 1 new. Compare with the photo before continuing.",
    );
    expect(DICTS.fr.readDone(3, 1)).toContain("Lecture terminée : 3 reconnu(s), 1 nouveau(x).");
    expect(READ_ERROR_MESSAGES.en.credits).not.toBe(READ_ERROR_MESSAGES.fr.credits);
  });
  it("ne traduit rien de ce qui va dans le bulletin Excel", () => {
    expect(guessFromClass("JSS 2")?.title).toBe("JUNIOR SECONDARY SCHOOL  EXAMINATION REPORT CARD");
    expect(scaleFor("waec")[0]?.remark).toBe("Distinction");
    expect(reportFileName("JSS 2", 1, "ALABI JOSHUA")).toBe("Report Card JSS 2 - 1 ALABI JOSHUA.xlsx");
  });
});
