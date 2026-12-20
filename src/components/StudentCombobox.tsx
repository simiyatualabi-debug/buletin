import { useState } from "react";
import { ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ROSTER_OPTIONS } from "@/data/roster";
import { useI18n } from "@/i18n";

// Garde les élèves dont un des mots du nom commence par le texte tapé.
function startsFilter(value: string, search: string): number {
  const q = search.trim().toLowerCase();
  if (!q) return 1;
  const v = value.toLowerCase();
  if (v.startsWith(q)) return 1;
  return v.split(/[\s—-]+/).some((w) => w.startsWith(q)) ? 0.5 : 0;
}

export function StudentCombobox({ onPick }: { onPick: (name: string, cls: string) => void }) {
  const [open, setOpen] = useState(false);
  const { t } = useI18n();
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label={t.searchStudentAria}
          className="h-11 w-full justify-between font-normal text-muted-foreground"
        >
          {t.searchStudent}
          <ChevronsUpDown className="size-4 shrink-0 opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) min-w-64 p-0" align="start">
        <Command filter={startsFilter}>
          <CommandInput placeholder={t.typeName} />
          <CommandList>
            <CommandEmpty>{t.noStudentFound}</CommandEmpty>
            <CommandGroup>
              {ROSTER_OPTIONS.map((o) => (
                <CommandItem
                  key={o.label}
                  value={o.label}
                  onSelect={() => {
                    onPick(o.name, o.cls);
                    setOpen(false);
                  }}
                >
                  {o.label}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
