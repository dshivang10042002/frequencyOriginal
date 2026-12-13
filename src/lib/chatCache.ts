import type { InfiniteData, QueryClient } from "@tanstack/react-query";

import type { ChatMessageRow } from "@/lib/chat";

/** Put a message at the newest end of an open conversation's cached pages (no-op if it isn't cached or already there). */
export function appendMessage(qc: QueryClient, row: ChatMessageRow) {
  qc.setQueryData<InfiniteData<ChatMessageRow[], string | null>>(
    ["chat-messages", row.conversation_id],
    (old) => {
      if (!old) return old;
      if (old.pages.some((page) => page.some((m) => m.id === row.id))) return old;
      const [first = [], ...rest] = old.pages;
      return { ...old, pages: [[row, ...first], ...rest] };
    },
  );
}
