import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export function SafetyActions({ userId, onBlocked }: { userId: string; onBlocked?: () => void }) {
  async function block() {
    if (!window.confirm("Block this person? You will no longer be friends or be matched in Duo.")) return;
    const { error } = await supabase.from("user_blocks").insert({ blocked_id: userId });
    if (error && error.code !== "23505") toast.error("Could not block. Try again.");
    else {
      toast.success("Blocked");
      onBlocked?.();
    }
  }

  async function report() {
    const reason = window.prompt("What happened?")?.trim();
    if (!reason) return;
    const { error } = await supabase
      .from("user_reports")
      .insert({ reported_id: userId, reason: reason.slice(0, 500) });
    if (error) toast.error("Could not send the report. Add a few more words and try again.");
    else toast.success("Report sent");
  }

  return (
    <span className="flex gap-2 text-xs text-muted-foreground">
      <button type="button" className="hover:text-foreground" onClick={() => void report()}>
        Report
      </button>
      <button type="button" className="hover:text-destructive" onClick={() => void block()}>
        Block
      </button>
    </span>
  );
}
