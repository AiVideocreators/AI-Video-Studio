// GET /api/avatars?token= -> { items:[{id,name,gender,image,tags}], next }  (HeyGen public avatar looks)
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });
export async function onRequestGet({ request, env }) {
  if (env.ACCESS_CODE && request.headers.get("X-Access-Code") !== env.ACCESS_CODE) return json({ error: "Enter your access code." }, 401);
  if (!env.HEYGEN_API_KEY) return json({ error: "HEYGEN_API_KEY is not set on the server." }, 500);
  const u = new URL(request.url), q = new URLSearchParams({ ownership: "public", limit: "50" });
  if (u.searchParams.get("token")) q.set("token", u.searchParams.get("token"));
  const r = await fetch("https://api.heygen.com/v3/avatars/looks?" + q, { headers: { "X-Api-Key": env.HEYGEN_API_KEY } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) return json({ error: (d.error && d.error.message) || "Could not load avatars (" + r.status + ")." }, 502);
  const items = (d.data || []).filter(x => !x.status || x.status === "completed")
    .map(x => ({ id: x.id, name: x.name, gender: x.gender, image: x.preview_image_url, tags: x.tags || [] }));
  return json({ items, next: d.has_more ? d.next_token : null });
}
