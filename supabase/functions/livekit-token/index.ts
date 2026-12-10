import { AccessToken, TrackSource } from "npm:livekit-server-sdk@2";
import {
  authenticateMember,
  corsHeaders,
  handleError,
  json,
  livekitConfig,
} from "../_shared/common.ts";

const TOKEN_TTL_SECONDS = 10 * 60;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { user, name, channelId } = await authenticateMember(req); // 401 / 403 handled inside
    const { url, apiKey, apiSecret } = livekitConfig();

    const at = new AccessToken(apiKey, apiSecret, {
      identity: user.id,
      name,
      ttl: TOKEN_TTL_SECONDS,
    });
    // The LiveKit room is created automatically on first join, named after the channel id.
    at.addGrant({
      roomJoin: true,
      room: channelId,
      canSubscribe: true,
      canPublish: true,
      canPublishData: true,
      canPublishSources: [TrackSource.MICROPHONE], // voice only: camera / screen share are rejected
    });

    return json({
      token: await at.toJwt(),
      url,
      ttl_seconds: TOKEN_TTL_SECONDS,
    });
  } catch (e) {
    return handleError(e);
  }
});
