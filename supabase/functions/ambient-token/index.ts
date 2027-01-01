import { AccessToken, TrackSource } from "npm:livekit-server-sdk@2";
import { authenticateUser, corsHeaders, handleError, HttpError, json, livekitConfig } from "../_shared/common.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const { user, admin, body } = await authenticateUser(req);
    const room = String(body.room);
    const { data: allowed } = await admin.rpc("ambient_access", { _room: room, _user: user.id });
    if (allowed !== true) throw new HttpError(403, "You can’t join voice here");
    const { data: p } = await admin.from("profiles").select("display_name, username").eq("id", user.id).maybeSingle();
    // device music is limited to private rooms
    const { data: own } = await admin.from("ambient_rooms").select("visibility").eq("id", room).maybeSingle();
    const sources = own && own.visibility !== "public" ? [TrackSource.MICROPHONE, TrackSource.SCREEN_SHARE_AUDIO] : [TrackSource.MICROPHONE];
    const { url, apiKey, apiSecret } = livekitConfig();
    const at = new AccessToken(apiKey, apiSecret, {
      identity: user.id,
      name: p?.display_name || p?.username || "Member",
      ttl: 600,
    });
    at.addGrant({ roomJoin: true, room: `ambient-${room}`, canSubscribe: true, canPublish: true,
      canPublishSources: sources });
    return json({ token: await at.toJwt(), url });
  } catch (e) {
    return handleError(e);
  }
});
