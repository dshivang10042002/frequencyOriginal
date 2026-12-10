import { RoomServiceClient } from "npm:livekit-server-sdk@2";
import {
  authenticateMember,
  corsHeaders,
  handleError,
  HttpError,
  json,
  livekitConfig,
} from "../_shared/common.ts";

const FLOOR_TTL_SECONDS = 60;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { user, name, admin, channelId, body } = await authenticateMember(req);
    const action = body.action;

    // --- acquire: atomically take the floor if it's empty / expired / already ours ----------
    if (action === "acquire") {
      const { data, error } = await admin.rpc("acquire_floor", {
        _channel_id: channelId,
        _user_id: user.id,
        _name: name,
        _ttl_seconds: FLOOR_TTL_SECONDS,
      });
      if (error) throw new HttpError(500, "Could not acquire floor");
      const row = Array.isArray(data) ? data[0] : data;
      return json({
        granted: !!row?.out_granted,
        speaker_id: row?.out_speaker_id ?? null,
        speaker_name: row?.out_speaker_name ?? null,
        remaining_seconds: Number(row?.out_remaining_seconds ?? 0),
      });
    }

    // --- release: only clears the floor if the caller currently holds it --------------------
    if (action === "release") {
      const { data, error } = await admin.rpc("release_floor", {
        _channel_id: channelId,
        _expected_speaker: user.id,
      });
      if (error) throw new HttpError(500, "Could not release floor");
      return json({ released: !!data });
    }

    // --- reap: any member can ask us to clear a floor held by someone who has left LiveKit ---
    // (covers "speaker closed their tab mid-sentence" when their own release never arrived)
    if (action === "reap") {
      const { data: floor } = await admin
        .from("channel_floor")
        .select("current_speaker_id")
        .eq("channel_id", channelId)
        .maybeSingle();
      const holder = floor?.current_speaker_id;
      if (!holder) return json({ reaped: false });

      const { url, apiKey, apiSecret } = livekitConfig();
      const svc = new RoomServiceClient(url.replace(/^wss:/, "https:").replace(/^ws:/, "http:"), apiKey, apiSecret);
      let present = false;
      try {
        const participants = await svc.listParticipants(channelId);
        present = participants.some((p) => p.identity === holder);
      } catch {
        present = false; // room no longer exists => nobody is in it
      }
      if (present) return json({ reaped: false });

      const { data, error } = await admin.rpc("release_floor", {
        _channel_id: channelId,
        _expected_speaker: holder,
      });
      if (error) throw new HttpError(500, "Could not reap floor");
      return json({ reaped: !!data });
    }

    throw new HttpError(400, "Unknown action");
  } catch (e) {
    return handleError(e);
  }
});
