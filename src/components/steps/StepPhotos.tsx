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

function PhotoBlock({
  title,
  hint,
  busy,
  onRead,
}: {
  title: string;
  hint: string;
  busy: boolean;
  onRead: (images: string[]) => void;
}) {
  const { t } = useI18n();
  const [images, setImages] = useState<string[]>([]);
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
    </Section>
  );
}

export function StepPhotos({
  state,
  update,
  onRead,
  onManual,
}: StepProps & {
  onRead: (result: { matched: number; added: number }) => void;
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
      const r = res.kind === "sheet" ? applySheet(state, res.sheet) : applyBehav(state, res.behav);
      update(() => r.state);
      onRead({ matched: r.matched, added: r.added });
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
        onRead={(imgs) => void run("sheet", imgs)}
      />

      {set.showBehav ? (
        <PhotoBlock
          title={t.behavTitle}
          hint={t.behavHint}
          busy={busy === "behav"}
          onRead={(imgs) => void run("behav", imgs)}
        />
      ) : null}

      <Section
        title={t.listTitle}
        hint={t.listHint}
      >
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

      <div className="flex justify-end">
        <Button variant="outline" size="lg" onClick={onManual}>
          {t.manual}
        </Button>
      </div>
    </div>
  );
}
