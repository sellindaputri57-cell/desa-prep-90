(() => {
"use strict";
// ===== PENGATURAN =====
const ADMIN_PIN = "DESA90";   // Ganti sebelum dibagikan.
const SHEETS_ENDPOINT = "";   // Tempel URL Web App Google Apps Script (berakhiran /exec) di sini.
// ======================

const KEY = "desaPrep90_v1";
const PASS = 80;
const CATS = {desa:"Pemerintahan desa",civics:"Pancasila dan UUD",language:"Bahasa Indonesia",math:"Matematika",general:"Pengetahuan umum",ethics:"Etika dan agama",computer:"Komputer",mixed:"Campuran"};
const TYPES = {materi:"Materi",evaluasi:"Evaluasi",latihan:"Latihan",praktik:"Praktik",tryout:"Tryout"};
const DAYS = window.CURRICULUM.days, TOTAL = DAYS.length;
const BANK = new Map(DAYS.flatMap(d => d.questions.map(q => [q.id, q])));
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const letter = i => String.fromCharCode(65 + i);

// ----- Penyimpanan -----
const isDay = n => Number.isInteger(n) && n >= 1 && n <= TOTAL;
const isObj = o => o && typeof o === "object" && !Array.isArray(o);
function normalize(raw) {
  const s = isObj(raw) ? raw : {}, arr = v => Array.isArray(v) ? v : [];
  const drafts = {};
  if (isObj(s.drafts)) for (const [k, d] of Object.entries(s.drafts))
    if (isDay(+k) && isObj(d) && isObj(d.answers)) drafts[k] = {seed: +d.seed || 1, answers: d.answers, startedAt: +d.startedAt || 0};
  return {
    name: String(s.name || "").slice(0, 60),
    completed: [...new Set(arr(s.completed).filter(isDay))],
    unlocked: isDay(s.unlocked) ? s.unlocked : 1,
    attempts: arr(s.attempts).filter(a => isObj(a) && isDay(a.day) && Number.isFinite(a.score)),
    wrong: [...new Set(arr(s.wrong).filter(id => BANK.has(id)))],
    tasks: isObj(s.tasks) ? s.tasks : {},
    queue: arr(s.queue).filter(isObj),
    drafts, admin: s.admin === true
  };
}
function load() {
  try { return normalize(JSON.parse(localStorage.getItem(KEY) || "{}")); }
  catch (e) { return normalize({}); }
}
let state = load();
if (!state.name) { try { state.name = (localStorage.getItem("desaParticipant") || "").slice(0, 60); } catch (e) {} }
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); $("storageWarn").hidden = true; }
  catch (e) { $("storageWarn").hidden = false; }
}

// ----- Keadaan layar -----
const canOpen = d => state.admin || d <= state.unlocked;
let activeDay = Math.min(state.unlocked, TOTAL);
let phase = phaseOf(activeDay);
let result = null;     // hasil kuis yang sedang ditampilkan
let practice = null;   // sesi latihan soal salah
let ticker = null;
function phaseOf(d) { return d <= 30 ? 1 : d <= 60 ? 2 : 3; }

// Urutan opsi diacak per percobaan, tetapi tetap sama bila halaman dimuat ulang.
function shuffled(n, seed) {
  const a = [...Array(n).keys()];
  let s = seed >>> 0 || 1;
  for (let i = n - 1; i > 0; i--) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; const j = Math.floor(s / 4294967296 * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const newSeed = () => 1 + Math.floor(Math.random() * 1e9);

// ----- Statistik -----
const dateKey = d => d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
function streak() {
  const dates = new Set(state.attempts.map(a => new Date(a.at)).filter(d => !isNaN(d)).map(dateKey));
  const d = new Date(); let n = 0;
  if (!dates.has(dateKey(d))) d.setDate(d.getDate() - 1);
  while (dates.has(dateKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function categoryStats() {
  const t = {};
  const add = (c, ok, n) => { if (CATS[c] && n > 0) { t[c] ??= [0, 0]; t[c][0] += ok; t[c][1] += n; } };
  for (const a of state.attempts) {
    if (isObj(a.byCategory)) for (const [c, v] of Object.entries(a.byCategory)) Array.isArray(v) && add(c, +v[0] || 0, +v[1] || 0);
    else add(a.category, +a.correct || 0, +a.total || 0);
  }
  return Object.entries(t).map(([c, [ok, n]]) => ({c, n, pct: Math.round(ok / n * 100)})).sort((a, b) => a.pct - b.pct);
}
const bestOf = day => state.attempts.filter(a => a.day === day).reduce((m, a) => Math.max(m, a.score), -1);

function renderStats() {
  const done = state.completed.length, scores = state.attempts.map(a => a.score);
  $("doneCount").textContent = done + "/" + TOTAL;
  $("progressBar").style.width = done / TOTAL * 100 + "%";
  $("progress").setAttribute("aria-valuenow", done);
  $("progressText").textContent = done === TOTAL ? "Program 90 hari selesai. Selamat!" : Math.round(done / TOTAL * 100) + "% selesai, sisa " + (TOTAL - done) + " hari belajar";
  $("bestScore").textContent = scores.length ? Math.max(...scores) : "–";
  $("avgScore").textContent = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : "–";
  $("streak").textContent = streak();
  const cs = categoryStats();
  $("catStats").innerHTML = cs.length
    ? cs.map(x => `<div class="cat"><div><span>${CATS[x.c]}</span><b>${x.pct}%</b></div><div class="bar"><i class="${x.pct < PASS ? "low" : ""}" style="width:${x.pct}%"></i></div></div>`).join("")
      + `<p class="muted">${cs[0].pct < PASS ? "Prioritas ulang: <b>" + CATS[cs[0].c] + "</b>" : "Semua kategori sudah mencapai " + PASS + "%. Pertahankan."}</p>`
    : `<p class="muted">Nilai tiap kategori muncul setelah kuis pertama.</p>`;
  const w = state.wrong.length;
  $("wrongText").textContent = w ? w + " soal menunggu dilatih ulang. Soal hilang dari daftar setelah dijawab benar." : "Belum ada. Soal yang salah di kuis akan terkumpul di sini.";
  $("practiceBtn").disabled = !w;
  $("sheetsStatus").textContent = !SHEETS_ENDPOINT ? "Belum dikonfigurasi" : state.queue.length ? state.queue.length + " hasil menunggu dikirim" : "Terhubung, tidak ada antrean";
}

function renderDays() {
  document.querySelectorAll("#phaseTabs button").forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.phase === phase)));
  $("dayList").innerHTML = DAYS.filter(d => phaseOf(d.day) === phase).map(d => {
    const done = state.completed.includes(d.day), open = canOpen(d.day), best = bestOf(d.day);
    const label = `Hari ${d.day}: ${d.title}${done ? ", selesai" : ""}${best >= 0 ? ", nilai terbaik " + best : ""}${open ? "" : ", terkunci"}`;
    return `<button type="button" class="daybtn${done ? " done" : ""}${d.day === activeDay && !practice ? " active" : ""}${d.type === "tryout" ? " try" : ""}" data-day="${d.day}" ${open ? "" : "disabled"} title="${esc(label)}" aria-label="${esc(label)}"${d.day === activeDay && !practice ? ' aria-current="true"' : ""}>${d.day}<small>${best >= 0 ? best : done ? "✓" : ""}</small></button>`;
  }).join("");
}

// ----- Materi dan kuis -----
function questionHtml(q, i, seed, answers, reveal) {
  const chosen = answers[q.id], known = chosen !== undefined, order = shuffled(q.options.length, seed + i * 7919);
  const opts = order.map((o, pos) => {
    const cls = reveal ? (o === q.answer ? " correct" : o === chosen ? " wrong" : "") : "";
    const mark = reveal ? (o === q.answer ? '<em>Benar</em>' : o === chosen ? '<em>Jawabanmu</em>' : "") : "";
    return `<label class="option${cls}"><input type="radio" name="${esc(q.id)}" value="${o}" ${chosen === o ? "checked" : ""} ${reveal ? "disabled" : ""}><span><b>${letter(pos)}.</b> ${esc(q.options[o])}</span>${mark}</label>`;
  }).join("");
  const ex = reveal ? `<div class="explain"><b>${!known ? "Tidak dijawab." : chosen === q.answer ? "Benar." : "Kurang tepat."} Jawaban: ${letter(order.indexOf(q.answer))}.</b> ${esc(q.explanation)}</div>` : "";
  return `<fieldset class="question" id="q-${esc(q.id)}"><legend>${i + 1}. ${esc(q.question)}</legend>${opts}${ex}</fieldset>`;
}
const listHtml = a => `<ul>${a.map(p => `<li>${esc(p)}</li>`).join("")}</ul>`;

function resultHtml(r) {
  const cats = Object.entries(r.byCategory);
  return `<div class="result ${r.score >= PASS ? "good" : ""}" id="resultBox" tabindex="-1"><div class="score">${r.score}</div><div><b>${r.correct} dari ${r.total} soal benar${r.late ? " (waktu habis)" : ""}</b><p>${r.score >= PASS ? "Bagus, materi ini sudah kamu kuasai." : "Baca pembahasan di bawah, lalu ulangi kuisnya."}</p>${cats.length > 1 ? `<p class="muted">${cats.map(([c, v]) => `${CATS[c]} ${v[0]}/${v[1]}`).join(" · ")}</p>` : ""}</div></div>`;
}

function render() {
  clearInterval(ticker); ticker = null;
  practice ? renderPractice() : renderLesson();
  renderDays();
}

function renderLesson() {
  const d = DAYS[activeDay - 1], n = d.questions.length, draft = state.drafts[activeDay];
  const showing = result && result.day === activeDay ? result : null;
  const running = !showing && draft && (!d.minutes || draft.startedAt);
  const best = bestOf(activeDay), tasks = state.tasks[activeDay] || [];
  let html = `<div class="eyebrow">Hari ${d.day} · Fase ${phaseOf(d.day)} · ${TYPES[d.type] || "Materi"}</div><h2 id="lessonTitle" tabindex="-1">${esc(d.title)}</h2><p>${esc(d.description)}</p>
    <div class="callout"><b>Inti hari ini</b><br>${esc(d.summary)}</div>`;
  if (d.points.length) html += `<h3>${d.type === "materi" ? "Yang perlu dipahami" : "Petunjuk"}</h3>${listHtml(d.points)}`;
  if (d.tasks.length) html += `<h3>Tugas praktik</h3>` + d.tasks.map((t, i) => `<label class="task"><input type="checkbox" data-task="${i}" ${Array.isArray(tasks) && tasks.includes(i) ? "checked" : ""}><span>${esc(t)}</span></label>`).join("");
  html += `<h3 class="quizhead">Kuis: ${n} soal${d.minutes ? ", " + d.minutes + " menit" : ""}</h3>`;
  if (best >= 0 && !showing) html += `<p class="muted">Nilai terbaikmu untuk hari ini: <b>${best}</b></p>`;
  if (showing) {
    html += resultHtml(showing) + d.questions.map((q, i) => questionHtml(q, i, showing.seed, showing.picks, true)).join("")
      + `<div class="actions">${activeDay < TOTAL ? `<button type="button" class="btn" data-act="next">Lanjut ke hari ${activeDay + 1}</button>` : ""}<button type="button" class="btn secondary" data-act="retry">Ulangi kuis</button></div>`;
  } else if (running) {
    html += `<div class="quizbar"><span id="answered"></span>${d.minutes ? '<b id="timer" role="timer"></b>' : ""}<div class="bar"><i id="quizProgress"></i></div></div>`
      + d.questions.map((q, i) => questionHtml(q, i, draft.seed, draft.answers, false)).join("")
      + `<p class="error" id="quizMessage" role="alert"></p><div class="actions"><button type="button" class="btn" data-act="submit">Kirim jawaban</button></div>`;
  } else {
    html += `<p class="muted">${d.minutes ? "Waktu berjalan setelah kamu menekan mulai dan tetap berjalan walau halaman ditutup. Jawaban terkirim otomatis saat waktu habis." : "Jawabanmu tersimpan otomatis. Nilai dan pembahasan muncul setelah dikirim."}</p>
      <div class="actions"><button type="button" class="btn" data-act="start">${best >= 0 ? "Ulangi kuis" : "Mulai kuis"}</button></div>`;
  }
  $("lesson").innerHTML = html;
  if (running) { updateBar(); if (d.minutes) { ticker = setInterval(tick, 500); tick(); } }
}

function updateBar() {
  const d = DAYS[activeDay - 1], n = Object.keys(state.drafts[activeDay].answers).length;
  $("answered").textContent = n + " dari " + d.questions.length + " terjawab";
  $("quizProgress").style.width = n / d.questions.length * 100 + "%";
}
function tick() {
  const d = DAYS[activeDay - 1], draft = state.drafts[activeDay];
  if (!draft) return;
  const left = Math.ceil((draft.startedAt + d.minutes * 60000 - Date.now()) / 1000);
  if (left <= 0) return submit(true);
  const t = $("timer");
  t.textContent = Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0");
  t.classList.toggle("urgent", left <= 60);
}

function start() {
  const d = DAYS[activeDay - 1];
  result = null;
  state.drafts[activeDay] = {seed: newSeed(), answers: {}, startedAt: d.minutes ? Date.now() : 0};
  save(); render();
  document.querySelector(".quizhead").scrollIntoView({block: "start"});
}

function submit(late = false) {
  const d = DAYS[activeDay - 1], draft = state.drafts[activeDay];
  if (!draft) return;
  const empty = d.questions.filter(q => draft.answers[q.id] === undefined);
  if (empty.length && !late) {
    if (!d.minutes) {
      $("quizMessage").textContent = `Masih ada ${empty.length} soal yang belum dijawab.`;
      const el = $("q-" + empty[0].id); el.scrollIntoView({block: "center"}); el.querySelector("input").focus({preventScroll: true});
      return;
    }
    if (!confirm(`${empty.length} soal belum dijawab dan akan dihitung salah. Kirim sekarang?`)) return;
    if (state.drafts[activeDay] !== draft) return; // waktu habis saat dialog terbuka
  }
  let correct = 0; const byCategory = {};
  for (const q of d.questions) {
    const ok = draft.answers[q.id] === q.answer, c = byCategory[q.category] ??= [0, 0];
    c[1]++;
    if (ok) { c[0]++; correct++; } else if (!state.wrong.includes(q.id)) state.wrong.push(q.id);
  }
  const total = d.questions.length, score = Math.round(correct / total * 100);
  const record = {id: Date.now().toString(36) + "-" + newSeed().toString(36), day: d.day, title: d.title, category: d.category, score, correct, total, byCategory,
    answers: d.questions.map(q => draft.answers[q.id] ?? -1), at: new Date().toISOString()};
  state.attempts.push(record);
  if (!state.completed.includes(d.day)) state.completed.push(d.day);
  state.unlocked = Math.max(state.unlocked, Math.min(TOTAL, d.day + 1));
  delete state.drafts[activeDay];
  if (SHEETS_ENDPOINT) state.queue.push({participant: state.name || "Peserta", ...record});
  result = {...record, seed: draft.seed, picks: draft.answers, late};
  save(); render(); renderStats();
  $("resultBox").scrollIntoView({block: "center"}); $("resultBox").focus({preventScroll: true});
  flushQueue();
}

// ----- Latihan soal yang pernah salah -----
function startPractice() {
  const ids = shuffled(state.wrong.length, newSeed()).slice(0, 10).map(i => state.wrong[i]);
  practice = {ids, seed: newSeed(), answers: {}};
  render(); scrollTop();
}
function renderPractice() {
  const n = practice.ids.length, done = Object.keys(practice.answers).length;
  const ok = practice.ids.filter(id => practice.answers[id] === BANK.get(id).answer).length;
  $("lesson").innerHTML = `<div class="eyebrow">Latihan ulang</div><h2 id="lessonTitle" tabindex="-1">Soal yang pernah salah</h2><p>Pembahasan muncul begitu kamu memilih jawaban. Latihan ini tidak mengubah nilai kuis.</p>`
    + practice.ids.map((id, i) => questionHtml(BANK.get(id), i, practice.seed, practice.answers, practice.answers[id] !== undefined)).join("")
    + `<p role="status"><b>${done} dari ${n} dijawab, ${ok} benar.</b></p><div class="actions">${done === n && state.wrong.length ? '<button type="button" class="btn" data-act="practice">Latihan lagi</button>' : ""}<button type="button" class="btn secondary" data-act="exit">Kembali ke materi</button></div>`;
}

// ----- Google Sheets: hasil antre di perangkat sampai server menjawab berhasil -----
let sending = false;
async function flushQueue() {
  if (!SHEETS_ENDPOINT || sending) return;
  sending = true;
  try {
    while (state.queue.length) {
      const item = state.queue[0];
      const res = await fetch(SHEETS_ENDPOINT, {method: "POST", headers: {"Content-Type": "text/plain;charset=utf-8"}, body: JSON.stringify(item)});
      const out = await res.json();
      if (!out.ok) throw new Error(out.error || "ditolak");
      state.queue = state.queue.filter(x => x !== item);
      save();
    }
  } catch (e) { console.warn("Pengiriman ke Google Sheets tertunda:", e); }
  finally { sending = false; renderStats(); }
}

// ----- Unduh dan pulihkan -----
function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], {type})), a = document.createElement("a");
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function exportCsv() {
  const cell = v => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const rows = [["nama", "tanggal", "hari", "materi", "kategori", "nilai", "benar", "total"], ...state.attempts.map(a => [state.name || "Peserta", a.at, a.day, a.title, CATS[a.category] || a.category, a.score, a.correct, a.total])];
  download("rekap-desa-prep-90.csv", "\ufeff" + rows.map(r => r.map(cell).join(",")).join("\r\n"), "text/csv;charset=utf-8");
}
async function restore(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch (e) { data = null; }
  if (!isObj(data) || !Array.isArray(data.completed) || !Array.isArray(data.attempts)) return alert("Berkas ini bukan cadangan DESA PREP 90.");
  if (!confirm("Progres di perangkat ini akan diganti dengan isi cadangan. Lanjutkan?")) return;
  state = normalize({...data, admin: state.admin}); reset();
}
function reset() {
  save(); result = practice = null; activeDay = Math.min(state.unlocked, TOTAL); phase = phaseOf(activeDay);
  $("name").value = state.name; greet(); renderStats(); render(); renderAdmin();
}

// ----- Navigasi dan admin -----
const scrollTop = () => { $("lessonPanel").scrollIntoView({block: "start"}); $("lessonTitle").focus({preventScroll: true}); };
function openDay(n) { activeDay = n; phase = phaseOf(n); practice = result = null; render(); scrollTop(); }
function renderAdmin() {
  $("adminControls").hidden = !state.admin; $("pinRow").hidden = state.admin;
  $("adminToggle").textContent = state.admin ? "Matikan mode admin" : "Aktifkan mode admin";
}
function greet() { $("greeting").textContent = state.name ? "Selamat belajar, " + state.name + "." : "Belajar terarah. Siap melayani."; }

const ACTIONS = {start, retry: start, submit: () => submit(false), next: () => openDay(activeDay + 1), practice: startPractice, exit: () => { practice = null; render(); scrollTop(); }};
$("lesson").addEventListener("click", e => { const b = e.target.closest("[data-act]"); if (b) ACTIONS[b.dataset.act](); });
$("lesson").addEventListener("change", e => {
  const t = e.target;
  if (t.dataset.task !== undefined) {
    const set = new Set(Array.isArray(state.tasks[activeDay]) ? state.tasks[activeDay] : []);
    t.checked ? set.add(+t.dataset.task) : set.delete(+t.dataset.task);
    state.tasks[activeDay] = [...set]; save();
  } else if (t.type === "radio" && practice) {
    const id = t.name; practice.answers[id] = +t.value;
    if (+t.value === BANK.get(id).answer) state.wrong = state.wrong.filter(x => x !== id);
    save(); renderPractice(); renderStats();
    const box = $("q-" + id); box.tabIndex = -1; box.focus({preventScroll: true});
  } else if (t.type === "radio" && state.drafts[activeDay]) {
    state.drafts[activeDay].answers[t.name] = +t.value; save(); updateBar(); $("quizMessage").textContent = "";
  }
});
$("dayList").addEventListener("click", e => { const b = e.target.closest("[data-day]"); if (b) openDay(+b.dataset.day); });
$("phaseTabs").addEventListener("click", e => { const b = e.target.closest("[data-phase]"); if (b) { phase = +b.dataset.phase; renderDays(); } });
$("practiceBtn").onclick = startPractice;
$("name").addEventListener("input", e => { state.name = e.target.value.trim().slice(0, 60); save(); greet(); });
$("backupBtn").onclick = () => download("cadangan-desa-prep-90.json", JSON.stringify({...state, admin: false, queue: []}), "application/json");
$("restoreBtn").onclick = () => $("restoreFile").click();
$("restoreFile").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) restore(f); };
$("resetBtn").onclick = () => { if (confirm("Hapus semua progres dan nilai di perangkat ini? Tindakan ini tidak dapat dibatalkan.")) { state = normalize({name: state.name, admin: state.admin, queue: state.queue}); reset(); } };
$("adminForm").onsubmit = e => {
  e.preventDefault();
  if (!state.admin && $("adminPin").value !== ADMIN_PIN) { $("adminMsg").textContent = "PIN admin salah."; return; }
  state.admin = !state.admin; $("adminPin").value = ""; $("adminMsg").textContent = "";
  save(); renderAdmin();
  if (!canOpen(activeDay)) openDay(state.unlocked); else renderDays();
};
$("unlockBtn").onclick = () => {
  const n = Number($("jumpDay").value);
  if (!isDay(n)) { $("adminMsg").textContent = "Masukkan hari 1 sampai " + TOTAL + "."; return; }
  state.unlocked = Math.max(state.unlocked, n); save(); $("adminMsg").textContent = "Hari 1 sampai " + state.unlocked + " sudah terbuka."; openDay(n);
};
$("exportBtn").onclick = exportCsv;
window.addEventListener("online", flushQueue);
// Bila dibuka di dua tab, ikuti data terbaru agar progres tidak saling menimpa.
window.addEventListener("storage", e => { if (e.key === KEY) { state = load(); if (!canOpen(activeDay)) activeDay = state.unlocked; $("name").value = state.name; greet(); renderStats(); render(); renderAdmin(); } });

$("name").value = state.name;
greet(); renderStats(); render(); renderAdmin(); flushQueue();
})();
