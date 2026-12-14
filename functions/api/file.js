// GET /api/file?u=<heygen video link>  Streams the finished video from your own address,
// so the browser can re-frame and export it. Only HeyGen links are allowed.
export async function onRequestGet({ request }) {
  let t;
  try { t = new URL(new URL(request.url).searchParams.get("u")); } catch { return new Response("Bad link", { status: 400 }); }
  if (t.protocol !== "https:" || !/(^|\.)heygen\.(ai|com)$/.test(t.hostname)) return new Response("Not allowed", { status: 403 });
  const h = {}; const range = request.headers.get("Range"); if (range) h.Range = range;
  const r = await fetch(t.toString(), { headers: h });
  const out = new Headers({ "Content-Type": r.headers.get("content-type") || "video/mp4", "Accept-Ranges": "bytes", "Cache-Control": "no-store" });
  for (const k of ["content-length", "content-range"]) if (r.headers.get(k)) out.set(k, r.headers.get(k));
  return new Response(r.body, { status: r.status, headers: out });
}
