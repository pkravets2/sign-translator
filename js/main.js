// Alien Intelligence: Lost in Translation.
// First contact -> three exchanges (it asks, you choose, you show it) -> its verdict -> the result.
import { Senses } from "./senses.js";
import { createSpace, MOOD_COLOURS } from "./space.js";
import { glyphs } from "./glyphs.js";
import { sound } from "./sound.js";
import { newMind, interpret, understood, verdict, replay } from "./mind.js";
import { EXCHANGES, BEHAVIOURS, ALIENS, VERDICTS } from "./story.js";

const $ = id => document.getElementById(id);
const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

const WATCH_MS = 30000;        // how long it waits for you to show it something
const HOLD_MS = 1500;          // a hand shape or expression must be held this long to count
const QUICK_MS = 500;          // a wave or head shake already takes a moment to spot
const STILL_GRACE_MS = 4000;   // time to read the prompt before doing nothing starts to count
const STILL_MS = 8000;         // doing nothing for this long counts as staying still
const REPORT_IDLE_MS = 150000; // an abandoned report resets for the next visitor

// A random alien to start with, unless the address asks for one: ?alien=watcher, counter or gardener.
function firstAlien() {
  const asked = ALIENS.findIndex(a => a.id === new URLSearchParams(location.search).get("alien"));
  return asked >= 0 ? asked : Math.floor(Math.random() * ALIENS.length);
}

const state = {
  view: "intro",               // intro | contact | report
  helpOpen: false,             // the welcome screen, reopened mid-visit
  camera: "none",              // none | on | off (playing with the pictures instead)
  mood: "idle",
  run: 0, mind: null, log: [],
  visit: firstAlien(),          // which alien comes next
  alien: null,
  choosing: null, watching: null,
};
let senses = null;
const space = createSpace($("space"));

// ---------- small pictures of each behaviour ----------
const hand = "M15 24h20v13a5 5 0 0 1-5 5H20a5 5 0 0 1-5-5z";
const ICONS = {
  wave: `<g transform="rotate(-14 24 30)"><path d="${hand}"/><path d="M18 24V10M23.5 24V7M29 24V8M34 24V12M15 32l-7-6"/></g><path d="M41 8q5 6 0 13M4 9q-4 5 0 11"/>`,
  palm: `<path d="${hand}"/><path d="M18 24V10M23.5 24V7M29 24V8M34 24V12M15 32l-7-6"/>`,
  handsUp: `<circle cx="24" cy="13" r="5"/><path d="M24 18v18M24 24L11 8M24 24L37 8M24 36l-7 9M24 36l7 9"/>`,
  thumb: `<path d="M17 24h20v12a5 5 0 0 1-5 5H22a5 5 0 0 1-5-5z"/><path d="M21 24V8M37 28H27M37 33H27"/>`,
  fist: `<path d="M13 20h22v16a5 5 0 0 1-5 5H18a5 5 0 0 1-5-5z"/><path d="M18.5 20v6M24 20v6M29.5 20v6M13 31h13"/>`,
  smile: `<circle cx="24" cy="24" r="16"/><path d="M16 28q8 9 16 0"/><path class="dot" d="M18 19v.1M30 19v.1"/>`,
  frown: `<circle cx="24" cy="24" r="16"/><path d="M16 33q8-8 16 0M13 15l7 3M35 15l-7 3"/><path class="dot" d="M18 22v.1M30 22v.1"/>`,
  shake: `<circle cx="24" cy="30" r="13"/><path d="M19 35h10M9 9h30M14 4l-6 5 6 5M34 4l6 5-6 5"/><path class="dot" d="M19 28v.1M29 28v.1"/>`,
  still: `<circle cx="24" cy="12" r="5"/><path d="M24 17v17M24 22l-8 11M24 22l8 11M24 34l-6 11M24 34l6 11"/>`,
};
const icon = id => `<svg class="icon" viewBox="0 0 48 48" aria-hidden="true">${ICONS[id]}</svg>`;
const nameOf = id => BEHAVIOURS.find(b => b.id === id);

const tiles = {};
for (const b of BEHAVIOURS) {
  const el = document.createElement("button");
  el.className = "tile";
  el.innerHTML = `${icon(b.id)}<span>${b.label}</span><i class="fill"></i>`;
  el.onclick = () => { if (state.watching && !state.helpOpen) lock(b.id, "button"); };
  $("behaviours").appendChild(el);
  tiles[b.id] = el;
}

// ---------- which alien ----------
function useAlien(alien) {
  state.alien = alien;
  space.setAlien(alien.form, alien.idle);
  sound.setVoice(alien.voice);
  document.documentElement.style.setProperty("--idle", `rgb(${alien.idle.join(",")})`);
  // The welcome shows this alien's own writing: a line it is already saying, and a question.
  $("introGlyphs").style.setProperty("--gap", `${alien.voice.gap}ms`);
  $("introGlyphs").innerHTML = glyphs(alien.opening, alien.script).html;
  $("stepAsk").innerHTML = `${glyphs("WHO", alien.script).html}<b>?</b>`;
}

// ---------- view, step, mood ----------
function syncView() {
  document.body.dataset.view = state.helpOpen ? "intro" : state.view;
  document.body.dataset.help = state.helpOpen ? "open" : "";
  // The alien is drawn behind the page, over whichever empty window the current screen gives it.
  const shown = document.body.dataset.view;
  if (shown === "contact") space.place("anchored", $("alien"));
  else if (shown === "report") space.place("anchored", $("resultAlien"), 0.72);
  else space.place("anchored", $("introAlien"), 0.8);
  $("helpBtn").textContent = state.helpOpen ? "Close" : "How it works";
  $("helpBtn").setAttribute("aria-expanded", state.helpOpen);
  $("beginBtn").textContent = state.helpOpen ? "Back to where I was" : "Start";
}
function setView(view) { state.view = view; syncView(); }
function setStep(step) {
  document.querySelectorAll("#steps li").forEach(li => li.classList.toggle("on", li.dataset.step === step));
}
function setMood(mood) {
  state.mood = mood;
  document.body.dataset.mood = mood;
  space.setMood(mood);
  sound.setMood(mood);
  if (senses) senses.ink = `rgb(${(MOOD_COLOURS[mood] || state.alien.idle).join(",")})`;
}
const caption = text => { $("prompt").textContent = text; };
const scanning = on => { document.body.dataset.scan = on ? "on" : ""; };

// A wait that stops counting while "How it works" is open.
async function pause(ms) {
  for (let left = ms; left > 0;) {
    await new Promise(r => setTimeout(r, 100));
    if (!state.helpOpen) left -= 100;
  }
}

// ---------- the alien speaks ----------
// Its marks appear one by one with a chirp each. A translation, if there is one, follows.
async function alienSays(text, translation) {
  const line = glyphs(text, state.alien.script);
  $("translation").textContent = "";
  $("glyphs").style.setProperty("--gap", `${state.alien.voice.gap}ms`);
  $("glyphs").innerHTML = line.html;
  const ms = sound.speak(line.count, state.mood);
  space.speak(ms);
  await pause(ms + 500);
  if (translation) $("translation").textContent = `≈ ${translation}`;
}

// ---------- you choose what you mean ----------
function choose(question, intents) {
  caption(question);
  $("choices").innerHTML = intents.map((it, i) =>
    `<button data-i="${i}"><b>${i + 1}</b><span>${esc(it.say)}</span></button>`).join("");
  return new Promise(resolve => {
    state.choosing = i => {
      if (!intents[i] || state.helpOpen) return;
      state.choosing = null;
      $("choices").innerHTML = "";
      sound.click();
      resolve(intents[i]);
    };
  });
}
$("choices").onclick = e => {
  const b = e.target.closest("button");
  if (b && state.choosing) state.choosing(Number(b.dataset.i));
};

// ---------- you show it, and it watches ----------
function watch() {
  const camera = state.camera === "on";
  caption(camera ? "Now say it without words. Use your hands or your face."
    : "Now say it without words. Pick one of the pictures on the left.");
  document.body.dataset.watching = camera ? "camera" : "pictures";
  scanning(camera);
  const now = performance.now();
  return new Promise(resolve => {
    state.watching = { resolve, deadline: camera ? now + WATCH_MS : Infinity, startedAt: now, candidate: null, since: now, votes: [] };
  });
}

function showProgress(id, amount) {
  for (const key in tiles) {
    const on = key === id;
    tiles[key].classList.toggle("on", on);
    tiles[key].lastElementChild.style.width = on ? `${amount * 100}%` : "0";
  }
}

// It has settled on what it saw. source: camera | button | timeout
function lock(behaviour, source) {
  const w = state.watching;
  if (!w) return;
  state.watching = null;
  document.body.dataset.watching = "";
  scanning(false);
  showProgress(behaviour, 1);
  sound.seen();
  w.resolve({ behaviour, source, snap: source === "camera" && senses ? senses.snapshot() : null });
}

// Called for every camera frame.
function onFrame(f) {
  if (f.face) space.lookAt(1 - f.face.x, f.face.y);          // the picture is mirrored for the visitor
  const w = state.watching;
  if (!w || state.helpOpen || state.camera !== "on") return;
  $("timerBar").style.width = `${Math.max(0, (w.deadline - f.now) / WATCH_MS) * 100}%`;
  if (f.now > w.deadline) return lock("still", "timeout");

  // What is the visitor doing, steadily enough to trust? "none" means nothing it knows.
  w.votes.push(f.doing || (f.present && !f.busy ? "none" : "unknown"));
  if (w.votes.length > 9) w.votes.shift();
  const counts = {};
  for (const v of w.votes) counts[v] = (counts[v] || 0) + 1;
  const [best, n] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  let candidate = n >= 5 && best !== "unknown" ? best : null;
  if (candidate === "none") candidate = f.now - w.startedAt > STILL_GRACE_MS ? "still" : null;
  if (candidate !== w.candidate) { w.candidate = candidate; w.since = f.now; }
  if (!candidate) return showProgress(null, 0);

  const need = candidate === "still" ? STILL_MS : candidate === "wave" || candidate === "shake" ? QUICK_MS : HOLD_MS;
  const amount = Math.min(1, (f.now - w.since) / need);
  showProgress(candidate, amount);
  if (amount >= 1) lock(candidate, "camera");
}

// ---------- the encounter ----------
// The mood each verdict leaves it in.
const VERDICT_MOOD = { peace: "friendly", false: "friendly", failure: "uncertain", hostile: "hostile" };
const REACTIONS = {
  friendly: "It eases toward you.",
  uncertain: "It hesitates.",
  hostile: "It pulls back and bristles.",
};

async function encounter() {
  const run = ++state.run;
  const alive = () => run === state.run;
  state.mind = newMind();
  state.log = [];
  useAlien(ALIENS[state.visit % ALIENS.length]);
  $("verdict").hidden = true;
  $("glyphs").innerHTML = ""; $("translation").textContent = ""; $("choices").innerHTML = "";
  showProgress(null, 0);
  setMood("idle");
  setStep("contact");
  setView("contact");

  // First contact: it speaks, nobody understands, so it starts to watch.
  caption("Something is here.");
  await pause(2200); if (!alive()) return;
  await alienSays(state.alien.opening); if (!alive()) return;
  caption("It is speaking. You cannot read it.");
  await pause(3400); if (!alive()) return;
  caption("It cannot hear you either. So it watches.");
  scanning(true);
  await pause(3600); if (!alive()) return;
  scanning(false);
  caption("A translator is guessing at its words. Treat them as rough.");
  await pause(3200); if (!alive()) return;

  for (let i = 0; i < EXCHANGES.length; i++) {
    const ex = EXCHANGES[i];
    setStep(i === 0 ? "contact" : "questions");
    caption("");
    await alienSays(ex.asks, `${ex.asks}?`); if (!alive()) return;

    const offerRepair = ex.repair && state.log.some(e => !e.understood);
    const intent = await choose("What do you want to tell it?", offerRepair ? [...ex.intents, ex.repair] : ex.intents);
    if (!alive()) return;
    const seen = await watch(); if (!alive()) return;

    caption("It saw you. It is deciding what that meant.");
    space.think(true);
    await pause(2000); if (!alive()) return;
    space.think(false);

    // Recognition is done. Now the alien decides what it meant.
    const reading = interpret(seen.behaviour, state.mind, state.alien.rules);
    state.log.push({ asks: ex.asks, intent, ...seen, ...reading, understood: understood(intent.tone, reading.tone) });
    setMood(reading.moodAfter);
    space.react(reading.tone);                 // the live reaction: it comes closer, or pulls away
    caption(REACTIONS[reading.tone]);
    await alienSays(reading.reply, `${reading.reply}.`); if (!alive()) return;
    await pause(3600); if (!alive()) return;
    showProgress(null, 0);
  }

  // Its verdict.
  setStep("verdict");
  $("glyphs").innerHTML = ""; $("translation").textContent = "";
  caption("It has seen enough. It is deciding what you are.");
  space.think(true);
  await pause(3200); if (!alive()) return;
  space.think(false);
  const kind = verdict(state.mind, state.log);
  state.verdict = kind;
  setMood(VERDICT_MOOD[kind]);
  space.react(VERDICT_MOOD[kind]);             // it comes forward to welcome you, or recoils
  sound.verdict(kind);
  await alienSays(VERDICTS[kind].alien, `${VERDICTS[kind].alien}.`); if (!alive()) return;
  caption("");
  $("verdictTitle").textContent = VERDICTS[kind].title;
  $("verdictLine").textContent = VERDICTS[kind].line;
  $("verdict").hidden = false;
}

// ---------- the result ----------
// One screen: its verdict, how often it understood, and for each question what you meant,
// what it saw and what it thought. The cards arrive one at a time.
const TICK = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l5 5 9-11"/></svg>`;
const CROSS = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`;
let reveal = [];

function showReport() {
  const log = state.log, alien = state.alien, kind = state.verdict;
  const right = log.filter(e => e.understood).length;

  $("resultWho").textContent = `${alien.name}\u2019s verdict`;
  $("resultTitle").textContent = VERDICTS[kind].title;
  $("resultLine").textContent = VERDICTS[kind].line;
  $("marks").innerHTML = log.map((e, i) =>
    `<i class="mark ${e.understood ? "right" : "wrong"}" style="--n:${i}">${e.understood ? TICK : CROSS}</i>`).join("");
  $("scoreLine").textContent = `It understood you ${right} of ${log.length} times`;

  $("cards").innerHTML = log.map((e, i) => {
    const saw = e.source === "timeout" ? "Nothing, so it counted stillness" : nameOf(e.behaviour).label;
    const unsure = e.swayed ? `<small>It was unsure, so it assumed the ${e.swayed === "hostile" ? "worst" : "best"}.</small>` : "";
    return `<article class="card ${e.understood ? "right" : "wrong"}" style="--n:${i}">
      <div><h4>You meant</h4><p>\u201c${esc(e.intent.say)}\u201d</p></div>
      <div class="saw">
        <figure>${e.snap ? `<img src="${e.snap}" alt="Camera still from this moment">` : icon(e.behaviour)}</figure>
        <div><h4>It saw</h4><p>${saw}</p></div>
      </div>
      <div><h4>It thought</h4><p>${e.reads}</p>${unsure}</div>
      <b class="stamp">${e.understood ? TICK : CROSS}${e.understood ? "Understood" : "Misread"}</b>
    </article>`;
  }).join("");

  // Why it read you that way, and what the other aliens would have made of the same moves.
  $("resultWhy").innerHTML = `<b>Why?</b> ${alien.learned}`;
  $("elsewhere").innerHTML = "Same moves, different alien:" + ALIENS.filter(a => a !== alien).map(a => {
    const end = replay(a, log).verdict;
    const look = { friendly: "right", hostile: "wrong" }[VERDICT_MOOD[end]] || "";
    return `<span class="pill ${look}"><b>${a.name}</b> ${VERDICTS[end].title.toLowerCase()}</span>`;
  }).join("");

  sound.quiet();
  setView("report");
  reveal.forEach(clearTimeout);
  reveal = log.map((e, i) => setTimeout(() => sound.mark(e.understood), 500 + i * 600));
  armIdleReset();
}
$("reportBtn").onclick = showReport;
$("reportNext").onclick = () => {
  state.visit++;                               // same visitor, a different alien
  clearTimeout(idleTimer);
  reveal.forEach(clearTimeout);
  encounter();
};

let idleTimer = null;
function armIdleReset() {
  clearTimeout(idleTimer);
  if (state.view === "report") idleTimer = setTimeout(reset, REPORT_IDLE_MS);
}
for (const type of ["pointerdown", "keydown", "wheel"]) document.addEventListener(type, armIdleReset, { passive: true });

// Back to the welcome for the next visitor, who meets a different alien. The camera stays on.
function reset() {
  state.run++;
  state.visit++;
  useAlien(ALIENS[state.visit % ALIENS.length]);
  state.watching = null; state.choosing = null; state.helpOpen = false;
  document.body.dataset.watching = "";
  scanning(false);
  clearTimeout(idleTimer);
  reveal.forEach(clearTimeout);
  setMood("idle");
  sound.quiet();
  setView("intro");
}
$("againBtn").onclick = reset;

// ---------- starting ----------
async function startCamera() {
  const status = $("camStatus");
  status.innerHTML = `<strong>Starting the camera…</strong><p>This takes a few seconds the first time.</p>`;
  setView("contact");
  caption("");
  try {
    senses = new Senses($("video"), $("overlay"));
    senses.onFrame = onFrame;
    await senses.start();
    state.camera = "on";
    document.body.dataset.camera = "on";
    encounter();
  } catch (err) {
    console.error(err);
    senses = null;
    status.innerHTML = `<strong>The camera did not start</strong>
      <p>Allow camera access for this page and try again, or play with the pictures instead.</p>
      <div class="cam-actions"><button id="retryBtn" class="primary">Try again</button>
      <button id="skipCamBtn">Play without a camera</button></div>`;
    $("retryBtn").onclick = startCamera;
    $("skipCamBtn").onclick = () => begin(false);
  }
}

function begin(withCamera) {
  sound.start();
  if (withCamera && state.camera === "on") return encounter();
  if (withCamera) return startCamera();
  state.camera = "off";
  document.body.dataset.camera = "off";
  $("camStatus").innerHTML = `<strong>Camera off</strong><p>When it is your turn, pick one of the pictures below.</p>`;
  encounter();
}
$("beginBtn").onclick = () => (state.helpOpen ? toggleHelp(false) : begin(state.camera !== "off"));
$("noCamBtn").onclick = () => begin(false);

// "How it works" reopens the welcome without losing your place. Everything waits while it is open.
let helpSince = 0;
function toggleHelp(open) {
  if (open === state.helpOpen || (open && state.view === "intro")) return;
  const now = performance.now();
  if (open) helpSince = now;
  else if (state.watching) {
    const away = now - helpSince;
    state.watching.deadline += away; state.watching.startedAt += away; state.watching.since = now;
  }
  state.helpOpen = open;
  syncView();
}
$("helpBtn").onclick = () => toggleHelp(!state.helpOpen);

$("soundBtn").onclick = () => {
  sound.start();
  sound.setEnabled(!sound.enabled);
  $("soundBtn").textContent = sound.enabled ? "Sound on" : "Sound off";
  $("soundBtn").setAttribute("aria-pressed", sound.enabled);
  if (sound.enabled) sound.seen();              // doubles as a sound check
};

// ---------- keyboard ----------
document.addEventListener("keydown", e => {
  const onButton = e.target instanceof Element && e.target.matches("button");
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (state.helpOpen) { if (e.key === "Escape" || (e.key === "Enter" && !onButton)) toggleHelp(false); return; }
  if (state.view === "intro") { if (e.key === "Enter" && !onButton) $("beginBtn").click(); return; }
  if (state.view === "report") { if (e.key === "Enter" && !onButton) $("reportNext").click(); return; }
  if (state.choosing && /^[1-4]$/.test(e.key)) return state.choosing(Number(e.key) - 1);
  if (e.key === "Enter" && !onButton && !$("verdict").hidden) $("reportBtn").click();
});

// The pictures for steps 2 and 3 on the welcome.
$("stepShow").innerHTML = icon("palm") + icon("smile");
$("stepJudge").innerHTML = `<i class="mark right">${TICK}</i><i class="mark wrong">${CROSS}</i>`;

useAlien(ALIENS[state.visit % ALIENS.length]);
syncView();
