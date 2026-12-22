// Textes de l'interface en français et en anglais. Rien ici ne va dans les bulletins Excel.
import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { RatingKey } from "@/lib/state";

export type Lang = "fr" | "en";
export const LANGS: Lang[] = ["fr", "en"];
export const LANG_KEY = "bulletins_lang";

const frRatings: Record<RatingKey, string> = {
  drawing: "Dessin",
  games: "Jeux",
  handwriting: "Écriture",
  punctuality: "Ponctualité",
  politeness: "Politesse",
  perseverance: "Persévérance",
  honesty: "Honnêteté",
  health: "Santé",
  helping: "Entraide",
  attentiveness: "Attention",
  attitude: "Attitude",
};

const fr = {
  // En-tête et pied de page
  steps: ["Paramètres", "Photos", "Vérifier", "Bulletins"],
  stepsNav: "Étapes",
  language: "Langue",
  themeToLight: "Passer au thème clair",
  themeToDark: "Passer au thème sombre",
  footer: "Vérifiez toujours les notes lues par l'IA avant de créer les bulletins.",

  // Recherche d'élève
  searchStudentAria: "Chercher un élève",
  searchStudent: "Chercher un élève de l'école…",
  typeName: "Tapez le début d'un nom…",
  noStudentFound: "Aucun élève trouvé.",

  // Étape 1
  studentClassTitle: "Élève et classe",
  studentClassHint: "Choisissez un élève : sa classe et le barème se règlent tout seuls.",
  loadClass: (n: number) => `Charger toute la classe (${n})`,
  listCount: (n: number, cls: string) =>
    `${n} élève${n > 1 ? "s" : ""} dans la liste — classe ${cls || "?"}`,
  classPeriodTitle: "Classe et période",
  classLabel: "Classe",
  term: "Trimestre",
  reportTitle: "Titre du bulletin",
  autoTitle: "Titre automatique selon la classe",
  year: "Année scolaire",
  daysOpen: "Jours d'ouverture de l'école",
  nextTerm: "Rentrée du prochain trimestre",
  scaleTitle: "Barème",
  caMax: "CA max",
  exMax: "Examen max",
  totalPerSubject: "Total par matière",
  colsOnPhoto: "Colonnes par matière sur la photo",
  cols2: "2 : CA, Examen",
  cols3: "3 : CA, Examen, Total",
  gradeType: "Type de mentions",
  schemeWaec: "WAEC (A1 … F9) — primaire et secondaire",
  schemeNursery: "Maternelle (A1, B+, B, B-, C, D)",
  thresholdsTitle: "Seuils des mentions",
  thresholdsHint: "Pourcentage minimum pour obtenir chaque mention.",
  below: "en dessous",
  thresholdAria: (code: string) => `Seuil ${code}`,
  subjectsTitle: "Matières (facultatif)",
  subjectsHint:
    "Une matière par ligne, dans l'ordre des colonnes. Laissez vide pour les lire sur la photo.",
  subjectsAria: "Matières",
  optionsTitle: "Options",
  optHigh: "Remplir la colonne « Highest score » (meilleure note de la classe)",
  optBehav: "Remplir psychomoteur et comportement",
  optCompact: "Bulletin compact : n'afficher que les matières suivies par l'élève",
  continuePhotos: "Continuer : photos →",

  // Étape 2
  maxPhotos: (n: number) => `Maximum ${n} photos.`,
  imageError: "Cette image n'a pas pu être ouverte.",
  takePhoto: "Prendre une photo",
  chooseGallery: "Choisir dans la galerie",
  photoAlt: (i: number) => `Photo ${i}`,
  removePhoto: (i: number) => `Retirer la photo ${i}`,
  reading: "Lecture en cours… (jusqu'à une minute)",
  readWithAI: "Lire la photo avec l'IA",
  manual: "Saisir à la main →",
  continueVerify: "Continuer : vérifier les notes →",
  sheetTitle: "Photo de la feuille de notes",
  sheetHint: "Photo nette, bien à plat, toute la feuille visible. Jusqu'à 4 photos.",
  behavTitle: "Photo présence & comportement (facultatif)",
  behavHint: "Feuille avec les présences, absences et les notes de comportement (1 à 5).",
  listTitle: "Liste officielle des élèves",
  listHint: "Un nom par ligne. L'IA s'en sert pour écrire les noms correctement.",
  listSaved: "Liste enregistrée.",
  saveList: "Enregistrer la liste",
  readDone: (matched: number, added: number) =>
    `Lecture terminée : ${matched} reconnu(s), ${added} nouveau(x). Comparez avec la photo avant de continuer.`,

  // Étape 3
  tooManySubjects: (cap: number, extra: number) =>
    `Le modèle de bulletin accepte au maximum ${cap} matières : les ${extra} dernière(s) seront ignorée(s).`,
  noScore: (n: number) => `${n} élève(s) sans aucune note : ils n'auront pas de bulletin.`,
  scoresTitle: "Notes",
  scoresHint: (ca: number, ex: number) =>
    `CA sur ${ca}, Examen sur ${ex}. En rouge : note hors barème. En orange : le total écrit sur la feuille ne correspond pas (le total calculé est gardé).`,
  student: "Élève",
  subjectAria: (j: number) => `Matière ${j}`,
  deleteSubjectAria: (name: string) => `Supprimer la matière ${name}`,
  confirmDeleteSubject: (name: string) => `Supprimer la matière « ${name} » et ses notes ?`,
  colExam: "Ex",
  total: "Total",
  studentNameAria: (i: number) => `Nom de l'élève ${i}`,
  examAria: "Examen",
  writtenTotal: (wt: string) => `Total écrit sur la feuille : ${wt}`,
  sheetSr: (wt: string) => ` (feuille : ${wt})`,
  deleteStudentAria: (name: string, i: number) => `Supprimer ${name || "l'élève " + i}`,
  confirmDeleteStudent: (name: string) => `Supprimer ${name} et ses notes ?`,
  noStudents: "Aucun élève pour l'instant. Ajoutez-en un, ou chargez la classe à l'étape 1.",
  addStudent: "Ajouter un élève",
  addSubject: "Ajouter une matière",
  behavSectionTitle: "Présence et comportement",
  behavSectionHint: "Jours présent / absent, puis notes de 1 à 5 (5 = le mieux).",
  present: "Présent",
  absent: "Absent",
  ratings: frRatings,
  fillFives: "Mettre 5 partout là où c'est vide",
  needScore: "Saisissez au moins une note pour créer les bulletins.",
  createReports: "Créer les bulletins →",

  // Étape 4
  templateMissing: (key: string) =>
    `Le modèle Excel « ${key}.xlsx » est introuvable ou n'est pas un fichier Excel valide. Ajoutez le fichier de l'école dans le dossier « templates », puis réessayez.`,
  reportsFailed:
    "Les bulletins n'ont pas pu être créés. Vérifiez que le modèle Excel de l'école n'est pas abîmé, puis réessayez.",
  creating: "Création des bulletins…",
  filling: "Remplissage des modèles Excel",
  retry: "Réessayer",
  reportsReady: (n: number) => `${n} bulletin${n > 1 ? "s" : ""} prêt${n > 1 ? "s" : ""}`,
  classLine: (cls: string, term: string, year: string) => `Classe ${cls} — ${term} ${year}`,
  downloadAll: "Tout télécharger (ZIP)",
  totalAvg: (total: string, avg: string, grade: string) =>
    `Total ${total} · Moyenne ${avg} · ${grade}`,
  downloadAria: (name: string) => `Télécharger le bulletin de ${name}`,
  download: "Télécharger",
  editScores: "← Modifier les notes",

  // Pages d'erreur
  notFoundTitle: "Page introuvable",
  notFoundText: "Cette page n'existe pas ou a été déplacée.",
  backHome: "Retour à l'accueil",
  errorTitle: "La page ne s'est pas chargée",
  errorText: "Un problème est survenu. Réessayez ou revenez à l'accueil.",
  home: "Accueil",
};

export type Dict = typeof fr;

const en: Dict = {
  steps: ["Settings", "Photos", "Check", "Report cards"],
  stepsNav: "Steps",
  language: "Language",
  themeToLight: "Switch to light theme",
  themeToDark: "Switch to dark theme",
  footer: "Always check the scores read by the AI before creating the report cards.",

  searchStudentAria: "Search a student",
  searchStudent: "Search a student…",
  typeName: "Type the start of a name…",
  noStudentFound: "No student found.",

  studentClassTitle: "Student and class",
  studentClassHint: "Pick a student: the class and the marking scheme are set automatically.",
  loadClass: (n) => `Load whole class (${n})`,
  listCount: (n, cls) => `${n} student${n === 1 ? "" : "s"} in the list — class ${cls || "?"}`,
  classPeriodTitle: "Class and period",
  classLabel: "Class",
  term: "Term",
  reportTitle: "Report card title",
  autoTitle: "Automatic title based on the class",
  year: "School year",
  daysOpen: "Days the school was open",
  nextTerm: "Next term begins",
  scaleTitle: "Marking scheme",
  caMax: "CA max",
  exMax: "Exam max",
  totalPerSubject: "Total per subject",
  colsOnPhoto: "Columns per subject on the photo",
  cols2: "2: CA, Exam",
  cols3: "3: CA, Exam, Total",
  gradeType: "Grade type",
  schemeWaec: "WAEC (A1 … F9) — primary and secondary",
  schemeNursery: "Nursery (A1, B+, B, B-, C, D)",
  thresholdsTitle: "Grade thresholds",
  thresholdsHint: "Minimum percentage needed for each grade.",
  below: "below",
  thresholdAria: (code) => `Threshold ${code}`,
  subjectsTitle: "Subjects (optional)",
  subjectsHint: "One subject per line, in column order. Leave empty to read them from the photo.",
  subjectsAria: "Subjects",
  optionsTitle: "Options",
  optHigh: "Fill the “Highest score” column (best score in the class)",
  optBehav: "Fill psychomotor skills and behaviour",
  optCompact: "Compact report card: only show the subjects the student takes",
  continuePhotos: "Continue: photos →",

  maxPhotos: (n) => `Maximum ${n} photos.`,
  imageError: "This image could not be opened.",
  takePhoto: "Take a photo",
  chooseGallery: "Choose from gallery",
  photoAlt: (i) => `Photo ${i}`,
  removePhoto: (i) => `Remove photo ${i}`,
  reading: "Reading… (up to one minute)",
  readWithAI: "Read the photo with AI",
  manual: "Enter by hand →",
  continueVerify: "Continue: check the scores →",
  sheetTitle: "Photo of the score sheet",
  sheetHint: "Sharp photo, sheet lying flat and fully visible. Up to 4 photos.",
  behavTitle: "Attendance & behaviour photo (optional)",
  behavHint: "Sheet with days present, days absent and behaviour ratings (1 to 5).",
  listTitle: "Official student list",
  listHint: "One name per line. The AI uses it to spell the names correctly.",
  listSaved: "List saved.",
  saveList: "Save the list",
  readDone: (matched, added) =>
    `Reading finished: ${matched} recognised, ${added} new. Compare with the photo before continuing.`,

  tooManySubjects: (cap, extra) =>
    `The report card template holds at most ${cap} subjects: the last ${extra} will be ignored.`,
  noScore: (n) => `${n} student(s) with no score: they will not get a report card.`,
  scoresTitle: "Scores",
  scoresHint: (ca, ex) =>
    `CA out of ${ca}, Exam out of ${ex}. In red: score outside the marking scheme. In orange: the total written on the sheet does not match (the computed total is kept).`,
  student: "Student",
  subjectAria: (j) => `Subject ${j}`,
  deleteSubjectAria: (name) => `Delete subject ${name}`,
  confirmDeleteSubject: (name) => `Delete the subject “${name}” and its scores?`,
  colExam: "Ex",
  total: "Total",
  studentNameAria: (i) => `Name of student ${i}`,
  examAria: "Exam",
  writtenTotal: (wt) => `Total written on the sheet: ${wt}`,
  sheetSr: (wt) => ` (sheet: ${wt})`,
  deleteStudentAria: (name, i) => `Delete ${name || "student " + i}`,
  confirmDeleteStudent: (name) => `Delete ${name} and their scores?`,
  noStudents: "No students yet. Add one, or load the class in step 1.",
  addStudent: "Add a student",
  addSubject: "Add a subject",
  behavSectionTitle: "Attendance and behaviour",
  behavSectionHint: "Days present / absent, then ratings from 1 to 5 (5 = best).",
  present: "Present",
  absent: "Absent",
  ratings: {
    drawing: "Drawing",
    games: "Games",
    handwriting: "Handwriting",
    punctuality: "Punctuality",
    politeness: "Politeness",
    perseverance: "Perseverance",
    honesty: "Honesty",
    health: "Health",
    helping: "Helping",
    attentiveness: "Attentiveness",
    attitude: "Attitude",
  },
  fillFives: "Put 5 everywhere it is empty",
  needScore: "Enter at least one score to create the report cards.",
  createReports: "Create the report cards →",

  templateMissing: (key) =>
    `The Excel template “${key}.xlsx” is missing or is not a valid Excel file. Add the school's file to the “templates” folder, then try again.`,
  reportsFailed:
    "The report cards could not be created. Check that the school's Excel template is not damaged, then try again.",
  creating: "Creating the report cards…",
  filling: "Filling the Excel templates",
  retry: "Try again",
  reportsReady: (n) => `${n} report card${n === 1 ? "" : "s"} ready`,
  classLine: (cls, term, year) => `Class ${cls} — ${term} ${year}`,
  downloadAll: "Download all (ZIP)",
  totalAvg: (total, avg, grade) => `Total ${total} · Average ${avg} · ${grade}`,
  downloadAria: (name) => `Download the report card of ${name}`,
  download: "Download",
  editScores: "← Edit the scores",

  notFoundTitle: "Page not found",
  notFoundText: "This page does not exist or has been moved.",
  backHome: "Back to home",
  errorTitle: "The page did not load",
  errorText: "Something went wrong. Try again or go back to the home page.",
  home: "Home",
};

export const DICTS: Record<Lang, Dict> = { fr, en };

/** Langue enregistrée dans le navigateur ; français par défaut. */
export function loadLang(): Lang {
  try {
    return localStorage.getItem(LANG_KEY) === "en" ? "en" : "fr";
  } catch {
    return "fr";
  }
}

export function saveLang(lang: Lang): void {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    /* stockage indisponible */
  }
}

interface I18n {
  lang: Lang;
  t: Dict;
  setLang: (lang: Lang) => void;
}

const I18nContext = createContext<I18n>({ lang: "fr", t: fr, setLang: () => undefined });

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("fr");
  // Le stockage du navigateur n'est lu qu'après l'affichage initial.
  useEffect(() => setLangState(loadLang()), []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const setLang = useCallback((l: Lang) => {
    saveLang(l);
    setLangState(l);
  }, []);
  const value = useMemo(() => ({ lang, t: DICTS[lang], setLang }), [lang, setLang]);
  return createElement(I18nContext.Provider, { value }, children);
}

export const useI18n = (): I18n => useContext(I18nContext);
