import {
  authenticateUser,
  corsHeaders,
  handleError,
  HttpError,
  isUuid,
  json,
} from "../_shared/common.ts";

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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { user, admin, body } = await authenticateUser(req);
    const action = body.action;

    // join: queue me (tags come from MY PROFILE, not the request) and try to pair right away.
    // mode: "voice" (voice room + chat) or "chat" (text only). You are only paired with the same mode.
    if (action === "join") {
      const mode = body.mode === "chat" ? "chat" : "voice";
      const { data, error } = await admin.rpc("duo_join", { _user_id: user.id, _mode: mode });
      if (error) throw new HttpError(500, "Could not start matching");
      return json(shape(Array.isArray(data) ? data[0] : data));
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
