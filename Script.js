/* Video Studio. The backend is /functions/api (Cloudflare Pages Functions) at the same address. */
const API = "/api", WPM = 150, MIN_SEC = 60, MAX_SEC = 300;
const $ = id => document.getElementById(id);
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const state = {
  avatar: null, voice: null, ratio: [9, 16], out: [1080, 1920],
  clonedId: store.get("studio.voiceId", null), sample: null, recorder: null, busy: false, err: "",
  av: { items: [], next: null, loading: false, done: false },
  vo: { items: [], next: null, loading: false, done: false }
};
const say = t => { $("status").textContent = t; $("status").classList.toggle("bad", t === state.err && !!t); };
const wait = ms => new Promise(r => setTimeout(r, ms));
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- theme + access code ---------- */
document.documentElement.dataset.theme = store.get("studio.theme", matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
const syncTheme = () => $("theme").textContent = document.documentElement.dataset.theme === "dark" ? "Light" : "Dark";
$("theme").onclick = () => {
  const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = t; store.set("studio.theme", t); syncTheme();
};
syncTheme();
$("access").value = localStorage.getItem("studio.code") || "";
$("access").onchange = () => { localStorage.setItem("studio.code", $("access").value); state.err = ""; if (state.av.error || state.vo.error || !state.av.items.length || !state.vo.items.length) resetLists(); else refresh(); };

async function api(path, opts = {}) {
  const r = await fetch(API + path, { ...opts, headers: { "X-Access-Code": $("access").value, ...(opts.headers || {}) } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `Server said ${r.status}`);
  return d;
}

/* ---------- avatars ---------- */
const avGrid = $("avatarGrid");
function avatarTile(a) {
  const b = document.createElement("button");
  b.type = "button"; b.className = "tile"; b.dataset.id = a.id; b.setAttribute("role", "option");
  b.innerHTML = (a.image ? `<img loading="lazy" src="${esc(a.image)}" alt="">` : "") + `<span class="nm">${esc(a.name)}</span>`;
  if (state.avatar && state.avatar.id === a.id) b.classList.add("on");
  return b;
}
function renderAvatars(full = true) {
  const q = $("avSearch").value.trim().toLowerCase(), g = $("avGender").value, filtered = !!(q || g), items = state.av.items;
  if (full || filtered || state.av.shown == null) {
    [...avGrid.querySelectorAll('.tile:not(.upload):not([data-id="photo"])')].forEach(n => n.remove()); state.av.shown = 0;
  }
  const list = filtered ? items.filter(a => (!g || (a.gender || "").toLowerCase() === g) && (!q || (a.name + " " + a.tags.join(" ")).toLowerCase().includes(q)))
                        : items.slice(state.av.shown);
  const frag = document.createDocumentFragment(); list.forEach(a => frag.append(avatarTile(a))); avGrid.append(frag);
  if (!filtered) state.av.shown = items.length;
  $("avCount").textContent = state.av.error || `${filtered ? list.length : items.length} shown, ${items.length} loaded`;
  $("avMore").hidden = state.av.done;
}
const debounce = (f, ms = 180) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };
const cacheGet = k => { const c = store.get("studio.cache." + k, null); return c && Date.now() - c.t < 36e5 ? c : null; };
const cacheSet = (k, d) => store.set("studio.cache." + k, { t: Date.now(), ...d });
async function loadAvatars() {
  const s = state.av; if (s.loading || s.done) return; s.loading = true; $("avMore").disabled = true;
  const first = !s.items.length, hit = first && cacheGet("av");
  if (hit) { s.items = hit.items; s.next = hit.next; s.done = !hit.next; s.loading = false; $("avMore").disabled = false; return renderAvatars(false); }
  try {
    const d = await api("/avatars" + (s.next ? "?token=" + encodeURIComponent(s.next) : ""));
    if (first) cacheSet("av", { items: d.items, next: d.next });
    s.items.push(...d.items); s.next = d.next; s.done = !d.next; s.error = "";
  } catch (e) { s.error = "Could not load avatars: " + e.message; }
  s.loading = false; $("avMore").disabled = false; renderAvatars(false);
}
avGrid.onclick = e => {
  const t = e.target.closest(".tile:not(.upload)"); if (!t) return;
  const a = state.av.items.find(x => x.id === t.dataset.id) || (state.avatar && state.avatar.id === t.dataset.id ? state.avatar : null);
  if (a && a.file) return pickAvatar({ type: "photo", id: "photo", name: "Your photo", image: a.image, file: a.file });
  if (a) pickAvatar({ type: "library", id: a.id, name: a.name, image: a.image });
};
function pickAvatar(a) {
  state.avatar = a; state.err = "";
  $("avChosen").textContent = "Avatar: " + a.name; $("avChosen").classList.add("ok");
  avGrid.querySelectorAll(".tile").forEach(n => n.classList.toggle("on", n.dataset.id === a.id));
  if (a.image) { $("avatarImg").src = a.image; $("avatarImg").hidden = false; $("empty").hidden = true; }
  refresh();
}
$("avatarFile").onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  const old = avGrid.querySelector('.tile[data-id="photo"]'); if (old) old.remove();
  const a = { type: "photo", id: "photo", name: "Your photo", image: URL.createObjectURL(f), file: f };
  const b = avatarTile(a); b.dataset.id = "photo"; avGrid.insertBefore(b, avGrid.children[1]);
  state.avatar = a; pickAvatar(a);
};
$("avMore").onclick = loadAvatars;
$("avSearch").oninput = debounce(renderAvatars); $("avGender").onchange = () => renderAvatars();
new IntersectionObserver(es => { if (es[0].isIntersecting) loadAvatars(); }, { root: avGrid, rootMargin: "200px" }).observe($("avMore"));

/* ---------- voices ---------- */
const player = new Audio(); let playingId = null;
function renderVoices() {
  const q = $("vSearch").value.trim().toLowerCase();
  const list = state.vo.items.filter(v => !q || (v.name + " " + v.language).toLowerCase().includes(q));
  $("voiceList").innerHTML = list.map(v => `<div class="v${state.voice && state.voice.id === v.id ? " on" : ""}" data-id="${esc(v.id)}">
    <div><b>${esc(v.name)}</b><small>${esc(v.language)}${v.gender ? ", " + esc(v.gender) : ""}</small></div>
    ${v.preview ? `<button type="button" class="ghost play" data-play="${esc(v.id)}">${playingId === v.id ? "Stop" : "Play"}</button>` : ""}</div>`).join("");
  $("vCount").textContent = state.vo.error || `${list.length} shown, ${state.vo.items.length} loaded`;
  $("vMore").hidden = state.vo.done;
}
async function loadVoices() {
  const s = state.vo; if (s.loading || s.done) return; s.loading = true; $("vMore").disabled = true;
  const p = new URLSearchParams();
  if ($("vLang").value) p.set("language", $("vLang").value);
  if ($("vGender").value) p.set("gender", $("vGender").value);
  if (s.next) p.set("token", s.next);
  const ck = "vo:" + ($("vLang").value || "all") + ":" + ($("vGender").value || "all"), first = !s.items.length, hit = first && cacheGet(ck);
  if (hit) { s.items = hit.items; s.next = hit.next; s.done = !hit.next; s.loading = false; $("vMore").disabled = false; return renderVoices(); }
  try { const d = await api("/voices?" + p); if (first) cacheSet(ck, { items: d.items, next: d.next }); s.items.push(...d.items); s.next = d.next; s.done = !d.next; s.error = ""; }
  catch (e) { s.error = "Could not load voices: " + e.message; }
  s.loading = false; $("vMore").disabled = false; renderVoices();
}
function reloadVoices() { state.vo = { items: [], next: null, loading: false, done: false }; renderVoices(); loadVoices(); }
$("vLang").onchange = $("vGender").onchange = reloadVoices;
$("vSearch").oninput = debounce(renderVoices);
$("vMore").onclick = loadVoices;
$("voiceList").onclick = e => {
  const pb = e.target.closest("[data-play]");
  if (pb) {
    const v = state.vo.items.find(x => x.id === pb.dataset.play);
    if (playingId === v.id) { player.pause(); playingId = null; } else { player.src = v.preview; player.play().catch(() => {}); playingId = v.id; }
    return renderVoices();
  }
  const row = e.target.closest(".v"); if (!row) return;
  const v = state.vo.items.find(x => x.id === row.dataset.id);
  setVoice({ mode: "library", id: v.id, name: v.name });
};
player.onended = () => { playingId = null; renderVoices(); };

function setVoice(v) {
  state.voice = v; state.err = "";
  $("vChosen").textContent = "Voice: " + v.name; $("vChosen").classList.add("ok");
  renderVoices(); refresh();
}
document.querySelectorAll(".tab").forEach(t => t.onclick = () => {
  document.querySelectorAll(".tab").forEach(x => x.classList.toggle("on", x === t));
  $("tab-lib").hidden = t.dataset.tab !== "lib"; $("tab-mine").hidden = t.dataset.tab !== "mine";
});

/* my voice: record or upload a sample to clone; or use a finished recording */
function gotSample(blob) {
  if (!blob) return;
  state.sample = blob; state.clonedId = null; store.set("studio.voiceId", null);
  $("samplePreview").src = URL.createObjectURL(blob); $("samplePreview").hidden = false;
  $("sampleHint").textContent = "Sample ready. Your voice is cloned when you press Generate.";
  setVoice({ mode: "cloned", name: "My cloned voice" });
}
$("voiceFile").onchange = e => gotSample(e.target.files[0]);
$("audioFile").onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  setVoice({ mode: "audio", file: f, name: "My recording: " + f.name });
};
$("recBtn").onclick = async () => {
  if (state.recorder) { state.recorder.stop(); return; }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const chunks = [], rec = new MediaRecorder(stream);
    rec.ondataavailable = e => chunks.push(e.data);
    rec.onstop = () => {
      stream.getTracks().forEach(t => t.stop()); state.recorder = null;
      $("recBtn").textContent = "Record sample"; $("recBtn").classList.remove("rec");
      gotSample(new Blob(chunks, { type: rec.mimeType }));
    };
    rec.start(); state.recorder = rec;
    $("recBtn").textContent = "Stop recording"; $("recBtn").classList.add("rec");
  } catch { $("sampleHint").textContent = "Microphone blocked. Allow access in your browser, or upload an audio file."; }
};
if (state.clonedId) {
  $("sampleHint").textContent = "Your saved cloned voice is ready. Record or upload a new sample only to replace it.";
  setVoice({ mode: "cloned", name: "My cloned voice (saved)" });
}

/* ---------- script ---------- */
const TEMPLATES = {
  intro: "Hi, I'm [your name], and I [what you do]. I help [who you help] to [result they get]. Here is what makes my work different: [point one], [point two], and [point three]. If this sounds useful, [how to reach you].",
  promo: "Meet [product name]. It solves one problem: [problem]. Here is how it works: [step one], [step two], [step three]. People use it to [benefit]. Right now you can get it for [offer]. Find it at [where to buy].",
  tips: "Here are three tips to [goal]. Tip one: [tip]. Here is why it works: [reason]. Tip two: [tip]. A quick example: [example]. Tip three: [tip]. Try these today, and follow for more."
};
$("template").onchange = e => { if (e.target.value) { $("script").value = TEMPLATES[e.target.value]; $("script").oninput(); e.target.value = ""; } };
const words = () => ($("script").value.trim().match(/\S+/g) || []).length;
const fmt = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
const lengthOk = () => { const s = words() / WPM * 60; return s >= MIN_SEC && s <= MAX_SEC; };
$("script").value = store.get("studio.script", "");
$("script").oninput = () => {
  state.err = ""; const n = words(), s = n / WPM * 60; store.set("studio.script", $("script").value);
  $("meterBar").style.width = Math.min(100, s / MAX_SEC * 100) + "%"; $("meterBar").classList.toggle("ok", lengthOk());
  $("durHint").textContent = `${n} words, about ${fmt(s)}. ` + (s < MIN_SEC ? `Add about ${Math.ceil((MIN_SEC - s) / 60 * WPM)} more words for 1:00.` :
    s > MAX_SEC ? `Cut about ${Math.ceil((s - MAX_SEC) / 60 * WPM)} words to fit 5:00.` : "Good length.");
  refresh();
};

/* ---------- shape ---------- */
const even = n => n - (n % 2);
function setRatio(w, h) {
  state.ratio = [w, h]; $("frame").style.aspectRatio = `${w}/${h}`;
  const L = 1920, W = w >= h ? L : Math.round(L * w / h), H = w >= h ? Math.round(L * h / w) : L;
  state.out = [even(W), even(H)]; $("sizeHint").textContent = `${state.out[0]} × ${state.out[1]}`;
}
$("ratios").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  document.querySelectorAll("#ratios button").forEach(x => x.classList.remove("on")); b.classList.add("on"); setRatio(+b.dataset.w, +b.dataset.h);
};
$("applyCustom").onclick = () => {
  const w = +$("cw").value, h = +$("ch").value;
  if (w > 0 && h > 0) { document.querySelectorAll("#ratios button").forEach(x => x.classList.remove("on")); setRatio(w, h); }
};
setRatio(9, 16);

/* ---------- generate ---------- */
function refresh() {
  const v = state.voice, ok = $("consent").checked && state.avatar && v && (v.mode === "audio" || lengthOk());
  $("generate").disabled = !ok || state.busy;
  if (state.busy) return;
  if (state.err) return say(state.err);
  say(!state.avatar ? "Pick an avatar." : !v ? "Pick a voice." : v.mode !== "audio" && !lengthOk() ? "Script needs to run 1:00 to 5:00." : !$("consent").checked ? "Confirm permission to continue." : "Ready.");
}
$("consent").onchange = refresh;

$("generate").onclick = async () => {
  state.err = ""; state.busy = true; $("generate").disabled = true; $("exportBtn").disabled = true;
  try {
    const v = state.voice, fd = new FormData();
    fd.append("ratio", state.ratio.join(":")); fd.append("script", $("script").value);
    if (state.avatar.type === "library") fd.append("avatarId", state.avatar.id); else fd.append("photo", state.avatar.file);
    if (v.mode === "library") fd.append("voiceId", v.id);
    else if (v.mode === "audio") fd.append("audio", v.file);
    else {
      if (!state.clonedId) {
        say("Cloning your voice…");
        const vf = new FormData(); vf.append("sample", state.sample);
        state.clonedId = (await api("/voice", { method: "POST", body: vf })).voiceId; store.set("studio.voiceId", state.clonedId);
      }
      fd.append("clonedVoiceId", state.clonedId);
    }
    say("Starting your video…");
    const { jobId } = await api("/video", { method: "POST", body: fd });
    addHistory(jobId); $("stage").scrollIntoView({ behavior: "smooth", block: "start" });
    await poll(jobId);
  } catch (err) { state.err = "Could not make the video: " + err.message; }
  state.busy = false; refresh();
};
async function poll(jobId) {
  const t0 = Date.now();
  for (;;) {
    const j = await api(`/video/${jobId}`);
    if (j.status === "failed") throw new Error(j.error || "The video could not be made.");
    if (j.status === "done") return showVideo(j.url);
    say(`Rendering… ${Math.round((Date.now() - t0) / 1000)}s. A 5 minute video can take several minutes.`);
    await wait(5000);
  }
}
function showVideo(url) {
  const v = $("player"); v.crossOrigin = "anonymous"; v.src = url; v.hidden = false;
  $("avatarImg").hidden = true; $("empty").hidden = true; $("exportBtn").disabled = false;
  $("dlOrig").href = url; $("dlOrig").hidden = false;
  say("Your video is ready. Press play, then export in the shape you want.");
}

/* ---------- my videos ---------- */
function addHistory(id) { const h = store.get("studio.history", []); h.unshift({ id, t: Date.now() }); store.set("studio.history", h.slice(0, 12)); renderHistory(); }
function renderHistory() {
  const h = store.get("studio.history", []); if (!h.length) return;
  $("history").innerHTML = h.map(x => `<button type="button" class="ghost" data-id="${esc(x.id)}"><span>${new Date(x.t).toLocaleString()}</span><span>Open</span></button>`).join("");
}
$("history").onclick = async e => {
  const b = e.target.closest("button"); if (!b || state.busy) return;
  state.busy = true; $("exportBtn").disabled = true;
  try { await poll(b.dataset.id); $("stage").scrollIntoView({ behavior: "smooth" }); } catch (err) { state.err = "Could not open that video: " + err.message; }
  state.busy = false; refresh();
};
renderHistory();

/* ---------- export: re-frame the finished video to the chosen shape ---------- */
$("exportBtn").onclick = async () => {
  const v = $("player"), [W, H] = state.out, k = Math.min(1, 1080 / Math.min(W, H));
  const cw = even(Math.round(W * k)), ch = even(Math.round(H * k));
  const c = document.createElement("canvas"); c.width = cw; c.height = ch; const ctx = c.getContext("2d");
  const draw = () => {
    const r = Math.max(cw / v.videoWidth, ch / v.videoHeight), w = v.videoWidth * r, h = v.videoHeight * r;
    ctx.drawImage(v, (cw - w) / 2, (ch - h) / 2, w, h);
    if (!v.ended && !v.paused) requestAnimationFrame(draw);
  };
  const out = c.captureStream(30);
  try { v.captureStream().getAudioTracks().forEach(t => out.addTrack(t)); } catch {}
  const mime = ["video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find(m => MediaRecorder.isTypeSupported(m));
  const rec = new MediaRecorder(out, { mimeType: mime, videoBitsPerSecond: 6e6 }), parts = [];
  rec.ondataavailable = e => parts.push(e.data);
  rec.onstop = () => {
    const a = $("download"); a.href = URL.createObjectURL(new Blob(parts, { type: mime }));
    a.download = `video-${state.ratio.join("x")}.${mime.includes("mp4") ? "mp4" : "webm"}`; a.textContent = "Download " + a.download; a.hidden = false;
    say("Export finished."); $("exportBtn").disabled = false;
  };
  $("exportBtn").disabled = true; say("Exporting in real time. Keep this tab open until it finishes…");
  v.currentTime = 0; v.muted = false; rec.start(); await v.play(); draw(); v.onended = () => rec.stop();
};

/* ---------- start ---------- */
function resetLists() {
  state.av = { items: [], next: null, loading: false, done: false }; state.vo = { items: [], next: null, loading: false, done: false };
  renderAvatars(); renderVoices(); loadAvatars(); loadVoices();
}
$("script").oninput(); renderAvatars(); renderVoices();
fetch(API + "/config").then(r => r.json()).then(c => {
  $("access").hidden = !c.locked;
  if (!c.ready) { state.err = "HEYGEN_API_KEY is not set on the server yet. Add it in Cloudflare, then redeploy."; refresh(); }
}).catch(() => {});
loadAvatars(); loadVoices();
