import { authenticateUser, corsHeaders, handleError, HttpError, json } from "../_shared/common.ts";

const decode = (s: string) => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const { user, admin, body } = await authenticateUser(req);
    const q = String(body.q ?? "").trim().toLowerCase().replace(/\s+/g, " ").slice(0, 80);
    if (q.length < 2) throw new HttpError(400, "Type at least 2 letters");

    // cached answers cost no quota
    const since = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
    const { data: hit } = await admin.from("yt_search_cache").select("results").eq("q", q).gt("created_at", since(7)).maybeSingle();
    if (hit) return json({ results: hit.results });

    const key = Deno.env.get("YOUTUBE_API_KEY");
    if (!key) throw new HttpError(500, "Search isn’t set up yet");
    const { count } = await admin.from("yt_search_log").select("*", { count: "exact", head: true }).eq("user_id", user.id).gt("created_at", since(1));
    if ((count ?? 0) >= 10) throw new HttpError(429, "You’ve used today’s 10 new searches. Paste a link instead.");
    await admin.from("yt_search_log").insert({ user_id: user.id });

    const url = new URL("https://www.googleapis.com/youtube/v3/search");
    url.search = new URLSearchParams({
      part: "snippet", type: "video", videoEmbeddable: "true", videoCategoryId: "10", safeSearch: "strict", maxResults: "8", q, key,
    }).toString();
    const res = await fetch(url);
    if (!res.ok) throw new HttpError(503, "Search is unavailable right now. Paste a link instead.");
    const data = await res.json();
    const results = (data.items ?? []).map((i: { id: { videoId: string }; snippet: { title: string; channelTitle: string; thumbnails: { default: { url: string } } } }) => ({
      id: i.id.videoId, title: decode(i.snippet.title).slice(0, 150), channel: decode(i.snippet.channelTitle), thumb: i.snippet.thumbnails.default.url,
    }));
    await admin.from("yt_search_cache").upsert({ q, results, created_at: new Date().toISOString() });
    await admin.from("yt_search_cache").delete().lt("created_at", since(7));
    return json({ results });
  } catch (e) {
    return handleError(e);
  }
});
