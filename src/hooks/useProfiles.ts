import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { PersonLite } from "@/lib/chat";

/** Public profile info (name, username, avatar) for a set of user ids, as a Map. */
export function useProfiles(ids: ReadonlyArray<string | null | undefined>) {
  const key = useMemo(
    () => [...new Set(ids.filter((x): x is string => !!x))].sort(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ids.join(",")],
  );
  const query = useQuery({
    queryKey: ["profiles", key.join(",")],
    enabled: key.length > 0,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url")
        .in("id", key);
      if (error) throw error;
      return data as PersonLite[];
    },
  });
  return useMemo(() => new Map((query.data ?? []).map((p) => [p.id, p])), [query.data]);
}
