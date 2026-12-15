// GET /api/voices?language=&gender=&token= -> { items:[{id,name,language,gender,preview}], next }  (HeyGen public voices)
const errMsg = d => (d && ((d.error && (d.error.message || (typeof d.error === "string" ? d.error : ""))) || d.message)) || "";
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });
export async function onRequestGet({ request, env }) {
  if (env.ACCESS_CODE && request.headers.get("X-Access-Code") !== env.ACCESS_CODE) return json({ error: "Enter your access code." }, 401);
  if (!env.HEYGEN_API_KEY) return json({ error: "HEYGEN_API_KEY is not set on the server." }, 500);
  const u = new URL(request.url), q = new URLSearchParams({ type: "public", limit: "100" });
  for (const k of ["language", "gender", "token"]) if (u.searchParams.get(k)) q.set(k, u.searchParams.get(k));
  const r = await fetch("https://api.heygen.com/v3/voices?" + q, { headers: { "X-Api-Key": env.HEYGEN_API_KEY } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) return json({ error: errMsg(d) || "Could not load voices (" + r.status + ")." }, 502);
  const items = (d.data || []).map(x => ({ id: x.voice_id, name: x.name, language: x.language, gender: x.gender, preview: x.preview_audio_url }));
  return new Response(JSON.stringify({ items, next: d.has_more ? d.next_token : null }), { headers: { "Content-Type": "application/json", "Cache-Control": "private, max-age=3600" } });
}
