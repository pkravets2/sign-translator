// Alien Intelligence: Lost in Translation.
// First contact -> three exchanges (it speaks, you respond, it reacts) -> its verdict -> the result.
// Nothing the alien says is ever translated. The visitor only sees how it seems to behave.
import { Senses } from "./senses.js";
import { createSpace, MOOD_COLOURS } from "./space.js";
import { glyphs } from "./glyphs.js";
import { sound } from "./sound.js";
import { newMind, interpret, verdict } from "./mind.js";
import { EXCHANGES, BEHAVIOURS, ALIENS, VERDICTS } from "./story.js";

const $ = id => document.getElementById(id);

const WATCH_MS = 12000;      // how long it waits for a response
const HOLD_MS = 1500;         // a hand shape or expression must be held this long to count
const QUICK_MS = 500;          // a wave or head shake already takes a moment to spot
const STILL_GRACE_MS = 3000;   // time to take in the prompt before doing nothing starts to count
const STILL_MS = 6000;         // doing nothing for this long counts as staying still (must fit inside WATCH_MS)
const REPORT_IDLE_MS = 150000; // an abandoned result resets for the next visitor

// A random alien to start with, unless the address asks for one: ?alien=watcher, counter or gardener.
function firstAlien() {
  const asked = ALIENS.findIndex(a => a.id === new URLSearchParams(location.search).get("alien"));
  return asked >= 0 ? asked : Math.floor(Math.random() * ALIENS.length);
}

const state = {
  view: "intro",               // intro | contact | report
  helpOpen: false,             // the briefing, open over whatever is on screen
  camera: "none",              // none | on | off (answering with the pictures instead)
  mood: "idle",
  run: 0, mind: null, log: [],
  visit: firstAlien(),          // which alien comes next
  alien: null,
  watching: null,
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
  // The welcome title has the same word behind it in this alien's own writing.
  ghost($("introGlyphs"), "CONNECTION");
  // So does the briefing, whose first picture is this alien asking something.
  ghost($("briefGlyphs"), "BRIEFING");
  $("stepAsk").innerHTML = `${glyphs("WHO", alien.script).html}<b>?</b>`;
}
function ghost(el, text) {
  el.style.setProperty("--gap", `${state.alien.voice.gap}ms`);
  el.innerHTML = glyphs(text, state.alien.script).html;
}

// ---------- view, mood, camera ----------
function syncView() {
  document.body.dataset.view = state.view;
  document.body.dataset.help = state.helpOpen ? "open" : "";
  // The alien is drawn behind the page, over whichever empty window the current screen gives it.
  if (state.view === "contact") space.place("anchored", $("alien"));
  else if (state.view === "report") space.place("anchored", $("resultAlien"), 0.72);
  else space.place("anchored", $("introAlien"), 0.8);
}
function setView(view) { state.view = view; syncView(); }
function setMood(mood) {
  state.mood = mood;
  document.body.dataset.mood = mood;
  space.setMood(mood);
  sound.setMood(mood);
  if (senses) senses.ink = `rgb(${(MOOD_COLOURS[mood] || state.alien.idle).join(",")})`;
}
function setCamera(mode) {
  state.camera = mode;
  document.body.dataset.camera = mode;
  $("camTag").textContent = mode === "on" ? "CAM 1" : "CAM OFF";
}
const caption = text => { $("prompt").textContent = text; };
const scanning = on => { document.body.dataset.scan = on ? "on" : ""; };

// A wait that stops counting while the briefing is open.
async function pause(ms) {
  for (let left = ms; left > 0;) {
    await new Promise(r => setTimeout(r, 100));
    if (!state.helpOpen) left -= 100;
  }
}

// ---------- the alien speaks ----------
// Its marks appear one by one with a chirp each. Nobody translates them.
async function alienSays(text) {
  const line = glyphs(text, state.alien.script);
  $("glyphs").style.setProperty("--gap", `${state.alien.voice.gap}ms`);
  $("glyphs").innerHTML = line.html;
  const ms = sound.speak(line.count, state.mood);
  space.speak(ms);
  await pause(ms + 500);
}

// ---------- it waits, and you have to respond ----------
function watch() {
  const camera = state.camera === "on";
  caption("It seems to wait for your response.");
  $("respondHow").textContent = camera ? "Use your hands or your face." : "Pick a picture below.";
  $("timerBar").style.width = "100%";
  document.body.dataset.watching = camera ? "camera" : "pictures";
  scanning(camera);
  const now = performance.now();
  return new Promise(resolve => {
    state.watching = { resolve, deadline: now + WATCH_MS, startedAt: now, candidate: null, since: now, votes: [] };
  });
}

// The time left to respond. Running out counts as doing nothing.
setInterval(() => {
  const w = state.watching;
  if (!w || state.helpOpen) return;
  const now = performance.now();
  $("timerBar").style.width = `${Math.max(0, (w.deadline - now) / WATCH_MS) * 100}%`;
  if (now > w.deadline) lock("still", "timeout");
}, 100);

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
  delete document.body.dataset.watching;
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
// All the visitor is told about a reaction: what it looks like from outside.
const REACTIONS = {
  friendly: "It seems to ease toward you.",
  uncertain: "It seems unsure of you.",
  hostile: "It seems to pull away.",
};

async function encounter() {
  const run = ++state.run;
  const alive = () => run === state.run;
  state.mind = newMind();
  state.log = [];
  useAlien(ALIENS[state.visit % ALIENS.length]);
  $("glyphs").innerHTML = "";
  showProgress(null, 0);
  setMood("idle");
  setView("contact");

  // First contact: it speaks, and nobody can read it.
  caption("Something is here.");
  await pause(2200); if (!alive()) return;
  await alienSays(state.alien.opening); if (!alive()) return;
  caption("It seems to be speaking to you.");
  await pause(2800); if (!alive()) return;

  for (const ex of EXCHANGES) {
    caption("");
    await alienSays(ex.asks); if (!alive()) return;
    const seen = await watch(); if (!alive()) return;

    caption("It seems to be thinking.");
    space.think(true);
    await pause(2000); if (!alive()) return;
    space.think(false);

    // Recognition is done. Now the alien decides what it meant.
    const reading = interpret(seen.behaviour, state.mind, state.alien.rules);
    // Reading meaning into a response that never came is never an understanding.
    state.log.push({ ...seen, ...reading, understood: reading.understood && seen.source !== "timeout" });
    setMood(reading.moodAfter);
    space.react(reading.tone);                 // the live reaction: it comes closer, or pulls away
    caption(REACTIONS[reading.tone]);
    await alienSays(reading.reply); if (!alive()) return;
    await pause(3000); if (!alive()) return;
    showProgress(null, 0);
  }

  // Its verdict: one last reaction, then the result.
  $("glyphs").innerHTML = "";
  caption("It seems to be deciding.");
  space.think(true);
  await pause(3200); if (!alive()) return;
  space.think(false);
  const kind = verdict(state.mind, state.log);
  state.verdict = kind;
  setMood(VERDICT_MOOD[kind]);
  space.react(VERDICT_MOOD[kind]);             // it comes forward to welcome you, or recoils
  sound.verdict(kind);
  caption("It seems to have decided.");
  await alienSays(VERDICTS[kind].alien); if (!alive()) return;
  await pause(2200); if (!alive()) return;
  showReport();
}

// ---------- the result ----------
// One screen: its verdict, then for each response what it saw and what it thought.
// Nothing here says why. That is left for the visitor to work out.
const SIGNS = {
  right: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l5 5 9-11"/></svg>`,
  wrong: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`,
  unsure: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 9a4 4 0 1 1 6.2 3.3c-1.4.9-2.2 1.7-2.2 3.2M12 19.6v.1"/></svg>`,
};
const STAMPS = { right: "Understood", wrong: "Misread", unsure: "Unsure" };
let reveal = [];

function showReport() {
  const log = state.log, kind = state.verdict;

  $("resultTitle").textContent = VERDICTS[kind].title;
  ghost($("resultGlyphs"), VERDICTS[kind].title);
  $("resultLine").textContent = VERDICTS[kind].line;

  $("cards").innerHTML = log.map((e, i) => {
    const how = e.understood ? "right" : e.unsure ? "unsure" : "wrong";
    const saw = e.source === "timeout" ? "Nothing it knew" : nameOf(e.behaviour).label;
    return `<article class="card ${how}" style="--n:${i}">
      <div class="saw">
        <figure>${e.snap ? `<img src="${e.snap}" alt="Camera still from this moment">` : icon(e.behaviour)}</figure>
        <div><h4>It saw</h4><p>${saw}</p></div>
      </div>
      <div><h4>It thought</h4><p>${e.reads}</p></div>
      <b class="stamp">${SIGNS[how]}${STAMPS[how]}</b>
    </article>`;
  }).join("");

  sound.quiet();
  setView("report");
  reveal.forEach(clearTimeout);
  reveal = log.map((e, i) => setTimeout(() => sound.mark(e.understood), 500 + i * 600));
  armIdleReset();
}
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
  state.watching = null; state.helpOpen = false;
  delete document.body.dataset.watching;
  scanning(false);
  clearTimeout(idleTimer);
  reveal.forEach(clearTimeout);
  setMood("idle");
  sound.quiet();
  $("briefing").hidden = true;
  afterBrief = null;
  setView("intro");
}
$("againBtn").onclick = reset;

// ---------- starting ----------
async function startCamera() {
  const status = $("camStatus");
  status.innerHTML = `<strong>Starting the camera…</strong><p>This takes a few seconds the first time.</p>`;
  setCamera("none");
  setView("contact");
  caption("");
  $("glyphs").innerHTML = "";
  try {
    senses = new Senses($("video"), $("overlay"));
    senses.onFrame = onFrame;
    await senses.start();
    setCamera("on");
    encounter();
  } catch (err) {
    console.error(err);
    senses = null;
    setCamera("off");
    status.innerHTML = `<strong>The camera did not start</strong>
      <p>Allow camera access for this page and try again.</p>
      <div class="cam-actions"><button id="retryBtn" class="primary">Try Again</button>
      <button id="skipCamBtn">Start Without Camera</button></div>`;
    $("retryBtn").onclick = startCamera;
    $("skipCamBtn").onclick = () => begin(false);
  }
}

function begin(withCamera) {
  sound.start();
  if (withCamera && state.camera === "on") return encounter();
  if (withCamera) return startCamera();
  setCamera("off");
  $("camStatus").innerHTML = `<strong>Camera off</strong><p>You will answer with the pictures below.</p>`;
  encounter();
}
// Start shows the briefing first, and the encounter begins when it is continued. That only
// happens on the way in from the welcome: meeting another alien skips it.
$("beginBtn").onclick = () => toggleHelp(true, () => begin(true));
$("noCamBtn").onclick = () => toggleHelp(true, () => begin(false));

// The briefing also opens from the top bar, over whatever is on screen. Everything waits
// while it is open.
let helpSince = 0, afterBrief = null;
function toggleHelp(open, then = null) {
  if (open === state.helpOpen) return;
  const now = performance.now();
  if (open) helpSince = now;
  else if (state.watching) {
    const away = now - helpSince;
    state.watching.deadline += away; state.watching.startedAt += away; state.watching.since = now;
  }
  afterBrief = open ? then : null;             // closing any other way than Continue cancels it
  state.helpOpen = open;
  $("briefing").hidden = !open;
  $("helpBtn").setAttribute("aria-expanded", open);
  syncView();
  (open ? $("briefClose") : $("helpBtn")).focus();
}
function continueBrief() {
  const next = afterBrief;
  toggleHelp(false);
  if (next) next();
}
$("helpBtn").onclick = () => toggleHelp(!state.helpOpen);
$("briefClose").onclick = continueBrief;

$("soundBtn").onclick = () => {
  sound.start();
  sound.setEnabled(!sound.enabled);
  $("soundWord").textContent = sound.enabled ? "Mute" : "Unmute";
  $("soundBtn").setAttribute("aria-pressed", !sound.enabled);
  if (sound.enabled) sound.seen();              // doubles as a sound check
};

// ---------- keyboard ----------
document.addEventListener("keydown", e => {
  const onButton = e.target instanceof Element && e.target.matches("button");
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (state.helpOpen) {
    if (e.key === "Escape") toggleHelp(false);
    else if (e.key === "Enter" && !onButton) continueBrief();
    return;
  }
  if (e.key !== "Enter" || onButton) return;
  if (state.view === "intro") $("beginBtn").click();
  else if (state.view === "report") $("reportNext").click();
});

// The pictures for steps 2 and 3 of the briefing.
$("stepShow").innerHTML = icon("palm") + icon("smile");
$("stepJudge").innerHTML = `<i class="mark right">${SIGNS.right}</i><i class="mark wrong">${SIGNS.wrong}</i>`;

useAlien(ALIENS[state.visit % ALIENS.length]);
syncView();
