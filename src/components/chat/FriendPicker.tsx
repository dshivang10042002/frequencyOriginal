import { useMemo, useState } from "react";
import { Search } from "lucide-react";

import { PersonAvatar } from "@/components/people/PersonAvatar";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { personName, type PersonLite } from "@/lib/chat";
import { cn } from "@/lib/utils";

/** A searchable list of friends. Pass `selected`+`onToggle` for multi-select, or `onPick` for tap-to-choose. */
export function FriendPicker({
  ids,
  people,
  selected,
  onToggle,
  onPick,
  empty,
}: {
  ids: string[];
  people: Map<string, PersonLite>;
  selected?: ReadonlySet<string>;
  onToggle?: (id: string) => void;
  onPick?: (id: string) => void;
  empty: React.ReactNode;
}) {
  const [query, setQuery] = useState("");

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ids
      .map((id) => ({ id, person: people.get(id) }))
      .filter(({ person }) => {
        if (!q) return true;
        return (
          personName(person).toLowerCase().includes(q) ||
          (person?.username ?? "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => personName(a.person).localeCompare(personName(b.person)));
  }, [ids, people, query]);

  if (ids.length === 0)
    return <div className="py-6 text-center text-sm text-muted-foreground">{empty}</div>;

  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search friends"
          aria-label="Search friends"
          className="pl-9"
        />
      </div>
      <ul className="mt-3 max-h-72 divide-y divide-border/50 overflow-y-auto pr-1">
        {rows.length === 0 && (
          <li className="py-6 text-center text-sm text-muted-foreground">
            No friends match &ldquo;{query}&rdquo;.
          </li>
        )}
        {rows.map(({ id, person }) => {
          const isSelected = selected?.has(id) ?? false;
          const content = (
            <>
              <PersonAvatar person={person} className="size-9" />
              <span className="min-w-0 flex-1 text-left">
                <span className="block truncate text-sm font-medium">{personName(person)}</span>
                {person?.username && (
                  <span className="block truncate text-xs text-muted-foreground">
                    @{person.username}
                  </span>
                )}
              </span>
              {onToggle && <Checkbox checked={isSelected} tabIndex={-1} aria-hidden="true" />}
            </>
          );
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => (onToggle ? onToggle(id) : onPick?.(id))}
                aria-pressed={onToggle ? isSelected : undefined}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-muted/50",
                  isSelected && "bg-primary/10",
                )}
              >
                {content}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
