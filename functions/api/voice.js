// POST /api/voice  (multipart: sample) -> { voiceId }
// Clones your voice with ElevenLabs. Needs a plan that includes instant voice cloning.
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });
const ext = t => /webm/.test(t) ? "webm" : /mp4|m4a|aac/.test(t) ? "m4a" : /ogg/.test(t) ? "ogg" : /wav/.test(t) ? "wav" : "mp3";

export async function onRequestPost({ request, env }) {
  if (env.ACCESS_CODE && request.headers.get("X-Access-Code") !== env.ACCESS_CODE) return json({ error: "Wrong access code." }, 401);
  if (!env.ELEVENLABS_API_KEY) return json({ error: "ELEVENLABS_API_KEY is not set on the server." }, 500);
  const form = await request.formData();
  const sample = form.get("sample");
  if (!sample || typeof sample === "string") return json({ error: "No voice sample received." }, 400);

  const out = new FormData();
  out.append("name", "studio-" + Date.now());
  out.append("remove_background_noise", "true");
  out.append("files", sample, "sample." + ext(sample.type || ""));

  const r = await fetch("https://api.elevenlabs.io/v1/voices/add", {
    method: "POST", headers: { "xi-api-key": env.ELEVENLABS_API_KEY }, body: out
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    const m = d.detail && (d.detail.message || (typeof d.detail === "string" ? d.detail : JSON.stringify(d.detail)));
    return json({ error: m || "Voice cloning failed." }, r.status);
  }
  return json({ voiceId: d.voice_id });
}
