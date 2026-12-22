import { useEffect, useRef, useState } from "react";
import { Camera, Images, Loader2, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { StudentCombobox } from "@/components/StudentCombobox";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { rosterFor } from "@/data/roster";
import { useI18n } from "@/i18n";
import { resizeImage } from "@/lib/images";
import { readSheet } from "@/lib/read-sheet.functions";
import { READ_ERROR_MESSAGES, type ReadInput } from "@/lib/read-sheet.types";
import { applyBehav, applySheet, pickStudent, saveOfficialList } from "@/lib/state";
import { Notice, Section, type StepProps } from "./shared";

const MAX_PHOTOS = 4;

export interface Photos {
  sheet: string[];
  behav: string[];
}
export interface ReadInfo {
  matched: number;
  added: number;
}
export interface Reads {
  sheet: ReadInfo | null;
  behav: ReadInfo | null;
}

function PhotoBlock({
  title,
  hint,
  busy,
  images,
  setImages,
  done,
  onRead,
}: {
  title: string;
  hint: string;
  busy: boolean;
  images: string[];
  setImages: (fn: (prev: string[]) => string[]) => void;
  done: string | null;
  onRead: (images: string[]) => void;
}) {
  const { t } = useI18n();
  const camRef = useRef<HTMLInputElement>(null);
  const galRef = useRef<HTMLInputElement>(null);

  const addFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const room = MAX_PHOTOS - images.length;
    if (files.length > room) toast.info(t.maxPhotos(MAX_PHOTOS));
    const out: string[] = [];
    for (const f of Array.from(files).slice(0, Math.max(0, room))) {
      try {
        out.push(await resizeImage(f));
      } catch {
        toast.error(t.imageError);
      }
    }
    if (out.length) setImages((prev) => [...prev, ...out].slice(0, MAX_PHOTOS));
  };

  return (
    <Section title={title} hint={hint}>
      <input
        ref={camRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          void addFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={galRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          void addFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2">
        <Button variant="secondary" className="h-11" onClick={() => camRef.current?.click()}>
          <Camera className="size-4" />
          {t.takePhoto}
        </Button>
        <Button variant="outline" className="h-11" onClick={() => galRef.current?.click()}>
          <Images className="size-4" />
          {t.chooseGallery}
        </Button>
      </div>
      {images.length > 0 ? (
        <ul className="grid grid-cols-4 gap-2">
          {images.map((src, i) => (
            <li key={i} className="relative aspect-square overflow-hidden rounded-lg border">
              <img src={src} alt={t.photoAlt(i + 1)} className="size-full object-cover" />
              <button
                type="button"
                aria-label={t.removePhoto(i + 1)}
                className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-foreground/80 text-background"
                onClick={() => setImages((prev) => prev.filter((_, k) => k !== i))}
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <Button
        className="h-11 w-full"
        disabled={images.length === 0 || busy}
        onClick={() => onRead(images)}
      >
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
        {busy ? t.reading : t.readWithAI}
      </Button>
      {done ? <Notice>{done}</Notice> : null}
    </Section>
  );
}

export function StepPhotos({
  state,
  update,
  photos,
  setPhotos,
  reads,
  onRead,
  onContinue,
  onManual,
}: StepProps & {
  photos: Photos;
  setPhotos: (fn: (prev: Photos) => Photos) => void;
  reads: Reads;
  onRead: (kind: "sheet" | "behav", result: ReadInfo) => void;
  onContinue: () => void;
  onManual: () => void;
}) {
  const { lang, t } = useI18n();
  const [busy, setBusy] = useState<"sheet" | "behav" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const set = state.settings;

  const namesText = state.students.map((s) => s.name).join("\n");
  const [listDraft, setListDraft] = useState(namesText);
  useEffect(() => setListDraft(namesText), [namesText]);

  const run = async (kind: "sheet" | "behav", images: string[]) => {
    setBusy(kind);
    setError(null);
    const names = state.students.length
      ? state.students.map((s) => s.name).filter(Boolean)
      : rosterFor(set.cls);
    const input: ReadInput = {
      kind,
      images,
      subjects: set.subjects,
      layout: set.layout,
      caMax: set.caMax,
      exMax: set.exMax,
      names,
      lang,
    };
    try {
      const res = await readSheet(input);
      if (!res.ok) {
        setError(res.message);
        return;
      }
      const apply = (s: typeof state) =>
        res.kind === "sheet" ? applySheet(s, res.sheet) : applyBehav(s, res.behav);
      // Les nombres affichés viennent de l'état courant ; l'état réel est mis à jour à partir
      // de la dernière version (la 2e lecture s'ajoute à la 1re au lieu de l'écraser).
      const r = apply(state);
      update((s) => apply(s).state);
      onRead(kind, { matched: r.matched, added: r.added });
    } catch {
      setError(READ_ERROR_MESSAGES[lang].error);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      {error ? (
        <Notice tone="error">
          <p>{error}</p>
          <Button variant="outline" size="sm" className="mt-2" onClick={onManual}>
            {t.manual}
          </Button>
        </Notice>
      ) : null}

      <PhotoBlock
        title={t.sheetTitle}
        hint={t.sheetHint}
        busy={busy === "sheet"}
        images={photos.sheet}
        setImages={(fn) => setPhotos((p) => ({ ...p, sheet: fn(p.sheet) }))}
        done={reads.sheet ? t.readDone(reads.sheet.matched, reads.sheet.added) : null}
        onRead={(imgs) => void run("sheet", imgs)}
      />

      {set.showBehav ? (
        <PhotoBlock
          title={t.behavTitle}
          hint={t.behavHint}
          busy={busy === "behav"}
          images={photos.behav}
          setImages={(fn) => setPhotos((p) => ({ ...p, behav: fn(p.behav) }))}
          done={reads.behav ? t.readDone(reads.behav.matched, reads.behav.added) : null}
          onRead={(imgs) => void run("behav", imgs)}
        />
      ) : null}

      <Section title={t.listTitle} hint={t.listHint}>
        <StudentCombobox onPick={(name, cls) => update((s) => pickStudent(s, name, cls))} />
        <Textarea
          aria-label={t.listTitle}
          rows={8}
          value={listDraft}
          onChange={(e) => setListDraft(e.target.value)}
        />
        <Button
          variant="secondary"
          onClick={() => {
            update((s) => saveOfficialList(s, listDraft.split("\n")));
            toast.success(t.listSaved);
          }}
        >
          {t.saveList}
        </Button>
      </Section>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" size="lg" onClick={onManual}>
          {t.manual}
        </Button>
        {reads.sheet || reads.behav ? (
          <Button size="lg" onClick={onContinue}>
            {t.continueVerify}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
