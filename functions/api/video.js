// POST /api/video (multipart: script, voiceId, media[photo]) -> { jobId }
// 1) ElevenLabs speaks the script in your cloned voice. 2) Audio and photo go to HeyGen.
// 3) HeyGen Avatar 6 animates the photo with the audio.
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });

export async function onRequestPost({ request, env }) {
  if (env.ACCESS_CODE && request.headers.get("X-Access-Code") !== env.ACCESS_CODE) return json({ error: "Wrong access code." }, 401);
  if (!env.ELEVENLABS_API_KEY || !env.HEYGEN_API_KEY) return json({ error: "ELEVENLABS_API_KEY or HEYGEN_API_KEY is not set on the server." }, 500);

  const form = await request.formData();
  const script = String(form.get("script") || "").trim();
  const voiceId = String(form.get("voiceId") || "");
  const media = form.get("media");
  if (!script || script.length > 9000) return json({ error: "Script is empty or longer than 9,000 characters." }, 400);
  if (!voiceId) return json({ error: "No voice yet. Record or upload a voice sample first." }, 400);
  if (!media || typeof media === "string") return json({ error: "No photo received." }, 400);

  try {
    const tts = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": env.ELEVENLABS_API_KEY, "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: JSON.stringify({ text: script, model_id: "eleven_multilingual_v2" })
    });
    if (!tts.ok) return json({ error: "Voice generation failed (" + tts.status + "). Check your ElevenLabs plan and credits." }, 502);
    const audio = await tts.blob();

    const upload = async (blob, name) => {
      const f = new FormData(); f.append("file", blob, name);
      const r = await fetch("https://api.heygen.com/v3/assets", { method: "POST", headers: { "X-Api-Key": env.HEYGEN_API_KEY }, body: f });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error((d.error && d.error.message) || "HeyGen upload failed (" + r.status + ").");
      return d.data.asset_id;
    };
    const [audioId, imageId] = await Promise.all([upload(audio, "speech.mp3"), upload(media, media.name || "avatar.jpg")]);

    const r = await fetch("https://api.heygen.com/v3/models/avatars", {
      method: "POST",
      headers: { "X-Api-Key": env.HEYGEN_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "heygen-avatar-6",
        reference_images: [{ type: "asset_id", asset_id: imageId }],
        audio: { type: "asset_id", asset_id: audioId },
        resolution: "1080p",
        motion_prompt: "Face the camera with a warm, natural expression and small, natural hand gestures."
      })
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return json({ error: (d.error && d.error.message) || "HeyGen could not start the video (" + r.status + ")." }, 502);
    return json({ jobId: d.data.video_id });
  } catch (e) {
    return json({ error: e.message || "Unexpected server error." }, 502);
  }
}
