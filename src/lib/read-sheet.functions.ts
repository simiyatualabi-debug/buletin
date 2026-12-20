// Appel de la Supabase Edge Function « read-sheet » (Gemini) depuis le navigateur.
import { supabase } from "@/integrations/supabase/client";
import { READ_ERROR_MESSAGES, type ReadInput, type ReadResult } from "./read-sheet.types";

const failure = (input: ReadInput, code: "error" | "json" = "error"): ReadResult => ({
  ok: false,
  code,
  message: READ_ERROR_MESSAGES[input.lang][code],
});

/** Lit une photo de feuille de notes (ou de présence/comportement) avec l'IA. */
export async function readSheet(input: ReadInput): Promise<ReadResult> {
  try {
    const { data, error } = await supabase.functions.invoke("read-sheet", { body: input });
    if (error) {
      console.error("read-sheet invoke error", error);
      return failure(input);
    }
    const res = data as ReadResult | null;
    if (!res || typeof res !== "object" || typeof res.ok !== "boolean") return failure(input, "json");
    return res;
  } catch (e) {
    console.error("read-sheet error", e);
    return failure(input);
  }
}
