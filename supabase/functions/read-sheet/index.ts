// Supabase Edge Function « read-sheet » (Deno) : lit une photo de feuille de notes
// (ou de présence/comportement) avec Google Gemini et renvoie un `ReadResult`.
//
// Le contrat d'entrée/sortie est celui de `src/lib/read-sheet.types.ts`.
// La réponse est TOUJOURS en HTTP 200 avec { ok: true, ... } ou { ok: false, code, message },
// pour que le frontend n'ait qu'un seul format à gérer.
//
// Secrets (supabase secrets set ...):
//   GEMINI_API_KEY   (obligatoire)  clé Google AI Studio
//   GEMINI_MODEL     (optionnel)    défaut : gemini-3.6-flash
//   ALLOWED_ORIGINS  (optionnel)    origines autorisées, séparées par des virgules

type Lang = "fr" | "en";
type ReadErrorCode = "rate" | "credits" | "json" | "error";
type Kind = "sheet" | "behav";

interface ReadInput {
  kind: Kind;
  images: string[];
  subjects: string[];
  layout: "2" | "3";
  caMax: number;
  exMax: number;
  names: string[];
  lang: Lang;
}

// --- À garder synchronisé avec READ_ERROR_MESSAGES dans src/lib/read-sheet.types.ts ---
const ERROR_MESSAGES: Record<Lang, Record<ReadErrorCode, string>> = {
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

const RATING_KEYS = [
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
];

// ---------------------------------------------------------------------------
// Prompts (identiques à src/lib/read-sheet.server.ts)
// ---------------------------------------------------------------------------

function namesPart(names: string[]): string {
  return names.length
    ? ` Official student names (match each row to the closest one and use the official spelling): ${JSON.stringify(names)}.`
    : "";
}

function sheetPrompt(i: ReadInput): string {
  const subj = i.subjects.length
    ? `The expected subjects, in column order, are ${i.subjects.join(", ")} (use them).`
    : "Read the subject names from the column headers (they may be written vertically); give them in UPPER CASE, in left-to-right order.";
  const cols = i.layout === "3" ? "CA, Exam, Total" : "CA, Exam";
  return (
    "You are reading a photo of a handwritten school score sheet. The header may show Class, Term and Academic year. " +
    subj +
    ` Under each subject there are ${i.layout} columns (${cols}); CA is out of ${i.caMax} and Exam is out of ${i.exMax}.` +
    " Each student has one row: align the numbers with the right name using the row number and position (numbers may sit slightly above the name line)." +
    namesPart(i.names) +
    ' Reply with only JSON: {"class":string|null,"term":string|null,"year":string|null,"subjects":[names],"students":[{"name":"...","scores":[{"ca":number|null,"exam":number|null,"total":number|null}, one per subject in order]}]}.' +
    ' "total" is the total written on the sheet if any, else null. Use null for empty or unreadable cells; never guess or compute. Keep students in sheet order, including those with no scores.'
  );
}

function behavPrompt(i: ReadInput): string {
  return (
    "You are reading a photo of a handwritten school sheet with attendance and behaviour ratings." +
    namesPart(i.names) +
    ` Ratings are 1-5 (5 = best), shown by a tick in a column. Rating keys: [${RATING_KEYS.join(",")}].` +
    ' Reply with only JSON: {"students":[{"name":"...","present":number|null,"absent":number|null,"ratings":{"drawing":number|null,...}}]}. Use null for anything unreadable; never guess.'
  );
}

// ---------------------------------------------------------------------------
// Normalisation de la réponse JSON de l'IA (identique à read-sheet.server.ts)
// ---------------------------------------------------------------------------

const num = (v: unknown): number | null => {
  if (typeof v === "number") return isFinite(v) ? v : null;
  if (typeof v === "string" && v.trim() !== "") {
    const n = parseFloat(v.replace(",", "."));
    return isFinite(n) ? n : null;
  }
  return null;
};
const str = (v: unknown): string | null =>
  typeof v === "string" && v.trim() !== "" ? v.trim() : typeof v === "number" ? String(v) : null;
const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

function extractJson(text: string): Record<string, unknown> | null {
  const a = text.indexOf("{");
  const b = text.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try {
    const p: unknown = JSON.parse(text.slice(a, b + 1));
    return p && typeof p === "object" && !Array.isArray(p) ? (p as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function toSheet(j: Record<string, unknown>) {
  if (!Array.isArray(j["students"])) return null;
  return {
    class: str(j["class"]),
    term: str(j["term"]),
    year: str(j["year"]),
    subjects: arr(j["subjects"])
      .map((s) => str(s))
      .filter((s): s is string => s !== null),
    students: arr(j["students"]).map((s) => {
      const o = obj(s);
      return {
        name: str(o["name"]) ?? "",
        scores: arr(o["scores"]).map((x) => {
          const c = obj(x);
          return { ca: num(c["ca"]), exam: num(c["exam"]), total: num(c["total"]) };
        }),
      };
    }),
  };
}

function toBehav(j: Record<string, unknown>) {
  if (!Array.isArray(j["students"])) return null;
  return {
    students: arr(j["students"]).map((s) => {
      const o = obj(s);
      const r = obj(o["ratings"]);
      const ratings: Record<string, number | null> = {};
      for (const k of RATING_KEYS) ratings[k] = num(r[k]);
      return { name: str(o["name"]) ?? "", present: num(o["present"]), absent: num(o["absent"]), ratings };
    }),
  };
}

// ---------------------------------------------------------------------------
// Validation de l'entrée (équivalent du schéma zod de read-sheet.functions.ts)
// ---------------------------------------------------------------------------

const DATA_URL_PREFIX = /^data:(image\/(?:jpeg|png|webp));base64,/;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

function isStringArray(v: unknown, maxItems: number, maxLen: number): v is string[] {
  return (
    Array.isArray(v) &&
    v.length <= maxItems &&
    v.every((s) => typeof s === "string" && s.length <= maxLen)
  );
}

function parseInput(raw: unknown): ReadInput | null {
  const d = obj(raw);
  const kind = d["kind"];
  const layout = d["layout"];
  const lang = d["lang"] === "en" ? "en" : "fr";
  const caMax = d["caMax"];
  const exMax = d["exMax"];
  const images = d["images"];
  if (kind !== "sheet" && kind !== "behav") return null;
  if (layout !== "2" && layout !== "3") return null;
  if (typeof caMax !== "number" || caMax < 1 || caMax > 100) return null;
  if (typeof exMax !== "number" || exMax < 1 || exMax > 100) return null;
  if (!Array.isArray(images) || images.length < 1 || images.length > 4) return null;
  if (!images.every((s) => typeof s === "string" && s.length <= 6_000_000 && DATA_URL_PREFIX.test(s))) {
    return null;
  }
  if (!isStringArray(d["subjects"], 30, 80)) return null;
  if (!isStringArray(d["names"], 200, 120)) return null;
  return {
    kind,
    images: images as string[],
    subjects: d["subjects"],
    layout,
    caMax,
    exMax,
    names: d["names"],
    lang,
  };
}

// ---------------------------------------------------------------------------
// CORS
// ---------------------------------------------------------------------------

function corsHeaders(origin: string | null): Record<string, string> {
  const allowed = (Deno.env.get("ALLOWED_ORIGINS") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const allowOrigin = allowed.length === 0 ? "*" : origin && allowed.includes(origin) ? origin : allowed[0]!;
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

function json(body: unknown, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { ...headers, "Content-Type": "application/json" },
  });
}

// ---------------------------------------------------------------------------
// Appel à Gemini (API REST, sans SDK)
// ---------------------------------------------------------------------------

class GeminiHttpError extends Error {
  constructor(
    public status: number,
    public body: string,
  ) {
    super(`Gemini HTTP ${status}`);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function callGemini(apiKey: string, model: string, input: ReadInput): Promise<string> {
  const prompt = input.kind === "sheet" ? sheetPrompt(input) : behavPrompt(input);
  const parts: unknown[] = [{ text: prompt }];
  for (const url of input.images) {
    const m = DATA_URL_PREFIX.exec(url)!;
    const data = url.slice(m[0].length);
    if (!BASE64.test(data)) throw new Error("bad base64");
    parts.push({ inline_data: { mime_type: m[1], data } });
  }

  const body = JSON.stringify({
    contents: [{ role: "user", parts }],
    generationConfig: {
      temperature: 0,
      responseMimeType: "application/json",
      maxOutputTokens: 32768,
    },
  });
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  let lastErr: unknown;
  // Une nouvelle tentative en cas de surcharge temporaire (503) ou d'erreur réseau.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body,
        signal: AbortSignal.timeout(110_000),
      });
      if (res.status === 503 && attempt === 0) {
        await res.body?.cancel();
        await sleep(1500);
        continue;
      }
      if (!res.ok) throw new GeminiHttpError(res.status, await res.text());
      const data = obj(await res.json());
      const cand = obj(arr(data["candidates"])[0]);
      const content = obj(cand["content"]);
      let text = "";
      for (const p of arr(content["parts"])) {
        const po = obj(p);
        if (po["thought"] === true) continue; // ignorer les « pensées » éventuelles
        if (typeof po["text"] === "string") text += po["text"];
      }
      if (!text) {
        console.error(
          "read-sheet: empty Gemini output",
          JSON.stringify({ finishReason: cand["finishReason"], promptFeedback: data["promptFeedback"] }),
        );
      }
      return text;
    } catch (e) {
      lastErr = e;
      if (e instanceof GeminiHttpError) throw e;
      if (attempt === 0) {
        await sleep(1000);
        continue;
      }
    }
  }
  throw lastErr;
}

function classifyHttpError(e: GeminiHttpError): ReadErrorCode {
  if (e.status === 429) {
    // Quota journalier épuisé (offre gratuite) → message « crédit épuisé » ; sinon simple limite de débit.
    return /PerDay|per day|daily/i.test(e.body) ? "credits" : "rate";
  }
  if (e.status === 402) return "credits";
  return "error";
}

// ---------------------------------------------------------------------------
// Point d'entrée
// ---------------------------------------------------------------------------

Deno.serve(async (req: Request): Promise<Response> => {
  const cors = corsHeaders(req.headers.get("Origin"));
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  let lang: Lang = "fr";
  const fail = (code: ReadErrorCode) =>
    json({ ok: false, code, message: ERROR_MESSAGES[lang][code] }, cors);

  if (req.method !== "POST") return fail("error");

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return fail("error");
  }
  lang = obj(raw)["lang"] === "en" ? "en" : "fr";

  const input = parseInput(raw);
  if (!input) {
    console.error("read-sheet: invalid input");
    return fail("error");
  }

  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) {
    console.error("read-sheet: GEMINI_API_KEY is not set");
    return fail("error");
  }
  const model = Deno.env.get("GEMINI_MODEL") || "gemini-3.6-flash";

  let text: string;
  try {
    text = await callGemini(apiKey, model, input);
  } catch (e) {
    if (e instanceof GeminiHttpError) {
      console.error("read-sheet: Gemini error", e.status, e.body.slice(0, 500));
      return fail(classifyHttpError(e));
    }
    console.error("read-sheet: error", e);
    return fail("error");
  }

  const j = extractJson(text);
  if (!j) return fail("json");

  if (input.kind === "sheet") {
    const sheet = toSheet(j);
    return sheet ? json({ ok: true, kind: "sheet", sheet }, cors) : fail("json");
  }
  const behav = toBehav(j);
  return behav ? json({ ok: true, kind: "behav", behav }, cors) : fail("json");
});
