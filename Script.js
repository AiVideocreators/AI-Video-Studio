/* ---------- CONFIG ----------
   The backend lives in /functions/api and runs on Cloudflare Pages at the same address.
   Set API_BASE to "" to switch back to demo mode. */
const API_BASE = "/api";
const MIN_SEC = 60, MAX_SEC = 300, WPM = 150;

const $ = id => document.getElementById(id);
const saved = (() => { try { return localStorage.getItem("studio.voiceId"); } catch { return null; } })();
const state = { avatarFile:null, voiceBlob:null, voiceId:saved, ratio:[9,16], videoUrl:null, recorder:null };

/* ---------- avatar ---------- */
$("avatarFile").onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  state.avatarFile = f;
  $("avatarName").textContent = f.name;
  if (f.type.startsWith("image/")) {
    $("avatarImg").src = URL.createObjectURL(f);
    $("avatarImg").hidden = false; $("empty").hidden = true;
  }
  refresh();
};

/* ---------- voice sample ---------- */
$("voiceFile").onchange = e => setVoice(e.target.files[0]);
function setVoice(blob){
  if (!blob) return;
  state.voiceBlob = blob; state.voiceId = null;
  try { localStorage.removeItem("studio.voiceId"); } catch {}
  $("voicePreview").src = URL.createObjectURL(blob);
  $("voicePreview").hidden = false;
  $("voiceHint").textContent = "Voice sample ready.";
  refresh();
}
$("recBtn").onclick = async () => {
  if (state.recorder) { state.recorder.stop(); return; }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({audio:true});
    const chunks = [], rec = new MediaRecorder(stream);
    rec.ondataavailable = e => chunks.push(e.data);
    rec.onstop = () => {
      stream.getTracks().forEach(t => t.stop());
      state.recorder = null;
      $("recBtn").textContent = "Record sample"; $("recBtn").classList.remove("rec");
      setVoice(new Blob(chunks,{type:rec.mimeType}));
    };
    rec.start(); state.recorder = rec;
    $("recBtn").textContent = "Stop recording"; $("recBtn").classList.add("rec");
  } catch { $("voiceHint").textContent = "Microphone blocked. Allow access in your browser, or upload an audio file."; }
};

/* ---------- script length ---------- */
const words = () => ($("script").value.trim().match(/\S+/g) || []).length;
const fmt = s => `${Math.floor(s/60)}:${String(Math.round(s%60)).padStart(2,"0")}`;
function lengthOk(){ const s = words()/WPM*60; return s >= MIN_SEC && s <= MAX_SEC; }
$("script").oninput = () => {
  const n = words(), s = n/WPM*60;
  $("meterBar").style.width = Math.min(100, s/MAX_SEC*100) + "%";
  $("meterBar").classList.toggle("ok", lengthOk());
  $("durHint").textContent = `${n} words, about ${fmt(s)}. ` +
    (s < MIN_SEC ? `Add about ${Math.ceil((MIN_SEC-s)/60*WPM)} more words for 1:00.` :
     s > MAX_SEC ? `Cut about ${Math.ceil((s-MAX_SEC)/60*WPM)} words to fit 5:00.` : "Good length.");
  refresh();
};

/* ---------- ratio ---------- */
function setRatio(w,h){
  state.ratio = [w,h];
  $("frame").style.aspectRatio = `${w}/${h}`;
  const long = 1920, W = w>=h ? long : Math.round(long*w/h), H = w>=h ? Math.round(long*h/w) : long;
  state.out = [even(W), even(H)];
  $("sizeHint").textContent = `${state.out[0]} × ${state.out[1]}`;
}
const even = n => n - (n % 2);
$("ratios").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  document.querySelectorAll("#ratios button").forEach(x => x.classList.remove("on"));
  b.classList.add("on"); setRatio(+b.dataset.w, +b.dataset.h);
};
$("applyCustom").onclick = () => {
  const w = +$("cw").value, h = +$("ch").value;
  if (w > 0 && h > 0) { document.querySelectorAll("#ratios button").forEach(x => x.classList.remove("on")); setRatio(w,h); }
};
setRatio(9,16);

/* ---------- generate ---------- */
function refresh(){
  $("generate").disabled = !($("consent").checked && state.avatarFile && (state.voiceBlob || state.voiceId) && lengthOk());
}
$("consent").onchange = refresh;
const say = t => $("status").textContent = t;
const wait = ms => new Promise(r => setTimeout(r, ms));

async function api(path, opts = {}){
  const r = await fetch(API_BASE + path, { ...opts, headers: { "X-Access-Code": $("access").value, ...(opts.headers || {}) } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `Server said ${r.status}`);
  return d;
}

$("generate").onclick = async () => {
  $("generate").disabled = true; $("exportBtn").disabled = true;
  try {
    if (!API_BASE) { await demo(); return; }
    if (!state.voiceId) {
      say("Cloning your voice…");
      const vf = new FormData(); vf.append("sample", state.voiceBlob);
      state.voiceId = (await api("/voice", { method:"POST", body:vf })).voiceId;
      try { localStorage.setItem("studio.voiceId", state.voiceId); } catch {}
    }
    say("Speaking your script and starting the video…");
    const fd = new FormData();
    fd.append("script", $("script").value); fd.append("voiceId", state.voiceId); fd.append("media", state.avatarFile);
    const { jobId } = await api("/video", { method:"POST", body:fd });
    const t0 = Date.now();
    for (;;) {
      await wait(5000);
      const j = await api(`/video/${jobId}`);
      if (j.status === "failed") throw new Error(j.error || "The video could not be made.");
      say(`Rendering… ${Math.round((Date.now() - t0) / 1000)}s. A 5 minute video can take several minutes.`);
      if (j.status === "done") { showVideo(j.url); break; }
    }
  } catch (err) { say("Something went wrong: " + err.message); }
  refresh();
};

async function demo(){
  for (let p = 0; p <= 100; p += 20) { say(`Demo mode: simulating render… ${p}%`); await wait(500); }
  say("Demo finished. Set API_BASE in Script.js to your backend to get a real video.");
  $("caption").textContent = $("script").value.split(/[.!?]/)[0].slice(0,120);
  $("caption").hidden = false; refresh();
}

function showVideo(url){
  state.videoUrl = url;
  const v = $("player");
  v.crossOrigin = "anonymous"; v.src = url; v.hidden = false;
  $("avatarImg").hidden = true; $("empty").hidden = true;
  $("exportBtn").disabled = false;
  say("Ready. Pick a shape and export.");
}

/* ---------- export: re-frame the finished video to the chosen shape ---------- */
$("exportBtn").onclick = async () => {
  const v = $("player"); const [W,H] = state.out;
  const scale = Math.min(1, 1080 / Math.min(W,H)); // keep browser export light
  const cw = even(Math.round(W*scale)), chh = even(Math.round(H*scale));
  const c = document.createElement("canvas"); c.width = cw; c.height = chh;
  const ctx = c.getContext("2d");
  const draw = () => {
    const r = Math.max(cw/v.videoWidth, chh/v.videoHeight), w = v.videoWidth*r, h = v.videoHeight*r;
    ctx.drawImage(v, (cw-w)/2, (chh-h)/2, w, h);
    if (!v.ended && !v.paused) requestAnimationFrame(draw);
  };
  const out = c.captureStream(30);
  try { v.captureStream().getAudioTracks().forEach(t => out.addTrack(t)); } catch {}
  const mime = ["video/mp4","video/webm;codecs=vp9,opus","video/webm"].find(m => MediaRecorder.isTypeSupported(m));
  const rec = new MediaRecorder(out, { mimeType:mime, videoBitsPerSecond:6e6 }), parts = [];
  rec.ondataavailable = e => parts.push(e.data);
  rec.onstop = () => {
    const a = $("download");
    a.href = URL.createObjectURL(new Blob(parts,{type:mime}));
    a.download = `video-${state.ratio.join("x")}.${mime.includes("mp4") ? "mp4" : "webm"}`;
    a.textContent = "Download " + a.download; a.hidden = false;
    say("Export finished."); $("exportBtn").disabled = false;
  };
  $("exportBtn").disabled = true; say("Exporting in real time. Keep this tab open until it finishes…");
  v.currentTime = 0; v.muted = false;
  rec.start(); await v.play(); draw();
  v.onended = () => rec.stop();
};

if (state.voiceId) { $("voiceHint").textContent = "Your saved voice is ready. Record or upload a new sample only to replace it."; refresh(); }
