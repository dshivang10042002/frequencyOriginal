import { createClient, type SupabaseClient, type User } from "npm:@supabase/supabase-js@2";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type Caller = {
  user: User;
  name: string;
  admin: SupabaseClient;
  channelId: string;
  body: Record<string, unknown>;
};

/**
 * 1. Requires a valid Supabase user JWT (Authorization header, or `access_token` in the body
 *    for the unload keepalive request that cannot set headers).
 * 2. Validates channel_id.
 * 3. Requires the caller to be a non-banned member of that channel, else 403.
 */
export async function authenticateMember(req: Request): Promise<Caller> {
  if (req.method !== "POST") throw new HttpError(405, "Method not allowed");

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    throw new HttpError(400, "Invalid JSON body");
  }

  const header = req.headers.get("Authorization") ?? "";
  const headerToken = header.toLowerCase().startsWith("bearer ") ? header.slice(7) : "";
  const token = headerToken || (typeof body.access_token === "string" ? body.access_token : "");
  if (!token) throw new HttpError(401, "Missing auth token");

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData.user) throw new HttpError(401, "Invalid or expired session");
  const user = userData.user;

  const channelId = body.channel_id;
  if (typeof channelId !== "string" || !UUID_RE.test(channelId)) {
    throw new HttpError(400, "channel_id must be a UUID");
  }

  // Equivalent to private.is_channel_member(): the `private` schema isn't reachable over
  // PostgREST, so we check the same row directly with the service role.
  const { data: member, error: memberErr } = await admin
    .from("channel_members")
    .select("is_banned")
    .eq("channel_id", channelId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (memberErr) throw new HttpError(500, "Membership check failed");
  if (!member || member.is_banned) throw new HttpError(403, "Not a member of this channel");

  const { data: profile } = await admin
    .from("profiles")
    .select("display_name, username")
    .eq("id", user.id)
    .maybeSingle();
  const name = profile?.display_name || profile?.username || "Member";

  return { user, name, admin, channelId, body };
}

export function handleError(e: unknown): Response {
  if (e instanceof HttpError) return json({ error: e.message }, e.status);
  console.error(e);
  return json({ error: "Internal error" }, 500);
}

export function livekitConfig() {
  const url = Deno.env.get("LIVEKIT_URL");
  const apiKey = Deno.env.get("LIVEKIT_API_KEY");
  const apiSecret = Deno.env.get("LIVEKIT_API_SECRET");
  if (!url || !apiKey || !apiSecret) throw new HttpError(500, "LiveKit is not configured");
  return { url, apiKey, apiSecret };
}
