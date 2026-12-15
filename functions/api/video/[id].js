// GET /api/video/:id -> { status: working|done|failed, url, error }
const errMsg = d => (d && ((d.error && (d.error.message || (typeof d.error === "string" ? d.error : ""))) || d.message)) || "";
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });
export async function onRequestGet({ request, params, env }) {
  if (env.ACCESS_CODE && request.headers.get("X-Access-Code") !== env.ACCESS_CODE) return json({ error: "Wrong access code." }, 401);
  const r = await fetch("https://api.heygen.com/v3/videos/" + encodeURIComponent(params.id), { headers: { "X-Api-Key": env.HEYGEN_API_KEY } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) return json({ error: errMsg(d) || "Could not check the video (" + r.status + ")." }, 502);
  const v = d.data || {};
  const status = v.status === "completed" ? "done" : (v.status === "failed" || v.status === "cancelled") ? "failed" : "working";
  return json({ status, url: v.video_url ? "/api/file?u=" + encodeURIComponent(v.video_url) : null, error: v.failure_message || null });
}
