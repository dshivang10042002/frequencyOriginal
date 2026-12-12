import { RoomServiceClient } from "npm:livekit-server-sdk@2";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import {
  authenticateUser,
  corsHeaders,
  handleError,
  HttpError,
  isUuid,
  json,
} from "../_shared/common.ts";

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void } | undefined;

/** A Duo channel is only considered for cleanup this long after it was created. */
const STALE_AFTER_MS = 15 * 60 * 1000;
const SWEEP_BATCH = 25;

type MatchRow = {
  out_status: string;
  out_channel_id: string | null;
  out_queued_at: string | null;
  out_shared: string[] | null;
};

function shape(row: MatchRow | undefined) {
  return {
    status: row?.out_status ?? "idle",
    channel_id: row?.out_channel_id ?? null,
    queued_at: row?.out_queued_at ?? null,
    shared_tags: row?.out_shared ?? [],
  };
}

/**
 * Safety net for Duo channels nobody explicitly left (closed tab, crashed browser).
 * A Duo channel older than 15 minutes is deleted when its LiveKit room is empty or gone
 * (or it has no members at all). LiveKit closes empty rooms by itself, so the room is never
 * deleted explicitly. Normal exits go through the `leave` action and are cleaned immediately.
 */
async function sweepStaleDuos(admin: SupabaseClient) {
  const url = Deno.env.get("LIVEKIT_URL");
  const key = Deno.env.get("LIVEKIT_API_KEY");
  const secret = Deno.env.get("LIVEKIT_API_SECRET");
  const svc = url && key && secret
    ? new RoomServiceClient(url.replace(/^wss:/, "https:").replace(/^ws:/, "http:"), key, secret)
    : null;

  const cutoff = new Date(Date.now() - STALE_AFTER_MS).toISOString();
  const { data: stale } = await admin
    .from("channels")
    .select("id, member_count")
    .eq("is_duo", true)
    .lt("created_at", cutoff)
    .limit(SWEEP_BATCH);

  for (const ch of stale ?? []) {
    let empty = ch.member_count === 0;
    if (!empty && svc) {
      try {
        const participants = await svc.listParticipants(ch.id);
        empty = participants.length === 0;
      } catch {
        empty = true; // room doesn't exist (never opened, or already closed after emptying)
      }
    }
    if (empty) await admin.from("channels").delete().eq("id", ch.id).eq("is_duo", true);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { user, admin, body } = await authenticateUser(req);
    const action = body.action;

    // join: queue me (tags come from MY PROFILE, not the request) and try to pair right away
    if (action === "join") {
      const { data, error } = await admin.rpc("duo_join", { _user_id: user.id });
      if (error) throw new HttpError(500, "Could not start matching");
      const out = json(shape(Array.isArray(data) ? data[0] : data));
      const sweep = sweepStaleDuos(admin).catch((e) => console.error("sweep failed", e));
      if (typeof EdgeRuntime !== "undefined") EdgeRuntime.waitUntil(sweep);
      return out;
    }

    // poll: did someone match me? (hands a match over exactly once)
    if (action === "poll") {
      const { data, error } = await admin.rpc("duo_poll", { _user_id: user.id });
      if (error) throw new HttpError(500, "Could not check match status");
      return json(shape(Array.isArray(data) ? data[0] : data));
    }

    // cancel: leave the queue (returns the match instead if one landed a split second earlier)
    if (action === "cancel") {
      const { data, error } = await admin.rpc("duo_cancel", { _user_id: user.id });
      if (error) throw new HttpError(500, "Could not cancel");
      return json(shape(Array.isArray(data) ? data[0] : data));
    }

    // leave: leave a Duo channel; the last person out deletes it
    if (action === "leave") {
      if (!isUuid(body.channel_id)) throw new HttpError(400, "channel_id must be a UUID");
      const { data, error } = await admin.rpc("duo_leave", {
        _user_id: user.id,
        _channel_id: body.channel_id,
      });
      if (error) throw new HttpError(500, "Could not leave");
      return json({ result: data });
    }

    throw new HttpError(400, "Unknown action");
  } catch (e) {
    return handleError(e);
  }
});
