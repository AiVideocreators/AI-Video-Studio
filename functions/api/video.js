// POST /api/video (multipart) -> { jobId }
// Avatar: avatarId (library) OR photo (your upload).
// Voice:  voiceId (HeyGen library) OR clonedVoiceId (your ElevenLabs clone) OR audio (your own recording).
// Also: script, ratio ("9:16").
const errMsg = d => (d && ((d.error && (d.error.message || (typeof d.error === "string" ? d.error : ""))) || d.message)) || "";
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });
const SHAPES = { "16:9": 16 / 9, "9:16": 9 / 16, "4:5": 4 / 5, "5:4": 5 / 4, "1:1": 1 };

export async function onRequestPost({ request, env }) {
  if (env.ACCESS_CODE && request.headers.get("X-Access-Code") !== env.ACCESS_CODE) return json({ error: "Wrong access code." }, 401);
  if (!env.HEYGEN_API_KEY) return json({ error: "HEYGEN_API_KEY is not set on the server." }, 500);
  const form = await request.formData();
  const script = String(form.get("script") || "").trim();
  const avatarId = form.get("avatarId"), photo = form.get("photo");
  const voiceId = form.get("voiceId"), cloned = form.get("clonedVoiceId"), audio = form.get("audio");
  if (!avatarId && !(photo && typeof photo !== "string")) return json({ error: "Pick an avatar or upload a photo." }, 400);
  if (!audio && !script) return json({ error: "Write a script first." }, 400);
  if (script.length > 9000) return json({ error: "Script is longer than 9,000 characters." }, 400);
  if (!voiceId && !cloned && !audio) return json({ error: "Pick a voice first." }, 400);

  const [w, h] = String(form.get("ratio") || "9:16").split(":").map(Number), want = w / h;
  const aspect_ratio = Object.keys(SHAPES).reduce((a, b) =>
    Math.abs(Math.log(SHAPES[b] / want)) < Math.abs(Math.log(SHAPES[a] / want)) ? b : a);

  const hg = { "X-Api-Key": env.HEYGEN_API_KEY };
  const upload = async (blob, name) => {
    const f = new FormData(); f.append("file", blob, name);
    const r = await fetch("https://api.heygen.com/v3/assets", { method: "POST", headers: hg, body: f });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(errMsg(d) || "HeyGen upload failed (" + r.status + ").");
    return d.data.asset_id;
  };
  try {
    const body = { title: "Video Studio", resolution: "1080p", aspect_ratio };
    if (avatarId) { body.type = "avatar"; body.avatar_id = String(avatarId); }
    else { body.type = "image"; body.image = { type: "asset_id", asset_id: await upload(photo, photo.name || "photo.jpg") }; }

    if (audio && typeof audio !== "string") {
      body.audio_asset_id = await upload(audio, audio.name || "voice.mp3");
    } else if (cloned) {
      if (!env.ELEVENLABS_API_KEY) return json({ error: "ELEVENLABS_API_KEY is not set on the server." }, 500);
      const tts = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(cloned)}?output_format=mp3_44100_128`, {
        method: "POST",
        headers: { "xi-api-key": env.ELEVENLABS_API_KEY, "Content-Type": "application/json", Accept: "audio/mpeg" },
        body: JSON.stringify({ text: script, model_id: "eleven_multilingual_v2" })
      });
      if (!tts.ok) return json({ error: "Voice generation failed (" + tts.status + "). Check your ElevenLabs plan and credits." }, 502);
      body.audio_asset_id = await upload(await tts.blob(), "speech.mp3");
    } else { body.script = script; body.voice_id = String(voiceId); }

    const r = await fetch("https://api.heygen.com/v3/videos", { method: "POST", headers: { ...hg, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return json({ error: errMsg(d) || "HeyGen could not start the video (" + r.status + ")." }, 502);
    return json({ jobId: d.data.video_id });
  } catch (e) { return json({ error: e.message || "Unexpected server error." }, 502); }
}
