// Types partagés entre le navigateur et le serveur pour la lecture des photos.
import type { Lang } from "@/i18n";

export interface SheetData {
  class: string | null;
  term: string | null;
  year: string | null;
  subjects: string[];
  students: {
    name: string;
    scores: { ca: number | null; exam: number | null; total: number | null }[];
  }[];
}
export interface BehavData {
  students: {
    name: string;
    present: number | null;
    absent: number | null;
    ratings: Record<string, number | null>;
  }[];
}
export type ReadErrorCode = "rate" | "credits" | "json" | "error";
export type ReadResult =
  | { ok: true; kind: "sheet"; sheet: SheetData }
  | { ok: true; kind: "behav"; behav: BehavData }
  | { ok: false; code: ReadErrorCode; message: string };

export interface ReadInput {
  kind: "sheet" | "behav";
  images: string[];
  subjects: string[];
  layout: "2" | "3";
  caMax: number;
  exMax: number;
  names: string[];
  /** Langue des messages d'erreur renvoyés (les consignes à l'IA restent en anglais). */
  lang: Lang;
}

export const READ_ERROR_MESSAGES: Record<Lang, Record<ReadErrorCode, string>> = {
  fr: {
    rate: "Trop de demandes en ce moment. Attendez une minute puis réessayez, ou saisissez les notes à la main.",
    credits:
      "Le crédit IA de l'application est épuisé. Rechargez-le, ou saisissez les notes à la main en attendant.",
    json: "L'IA n'a pas renvoyé un résultat lisible. Reprenez une photo plus nette et bien éclairée, ou saisissez les notes à la main.",
    error:
      "La lecture de la photo a échoué. Vérifiez la connexion puis réessayez, ou saisissez les notes à la main.",
  },
  en: {
    rate: "Too many requests right now. Wait a minute and try again, or enter the scores by hand.",
    credits:
      "The app's AI credit has run out. Top it up, or enter the scores by hand in the meantime.",
    json: "The AI did not return a readable result. Take a sharper, well-lit photo, or enter the scores by hand.",
    error:
      "Reading the photo failed. Check the connection and try again, or enter the scores by hand.",
  },
};
