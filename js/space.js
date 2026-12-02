// The 3D space and the aliens that appear in it, drawn with three.js.
// Three different kinds of body. Each shows its attitude in its own way:
//   eye     a dark orb with one eye and a coat of spines that bristle
//   crystal a core with shards in orbit that fall into order or turn outward like blades
//   bloom   a bell with petals that open or shut, trailing soft tendrils
// Nothing here decides anything. It only shows what mind.js decided.
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

export const MOOD_COLOURS = {
  friendly: [111, 242, 176],
  uncertain: [255, 204, 85],
  hostile: [255, 91, 74],
};

// How each attitude moves: bristle = how far it pushes outward, jitter = how unsteady,
// speed = how fast it turns, shut = how tightly it closes up.
const LOOKS = {
  idle: { bristle: 0.2, jitter: 0.05, speed: 0.3, shut: 0 },
  friendly: { bristle: 0.06, jitter: 0, speed: 0.2, shut: 0 },
  uncertain: { bristle: 0.45, jitter: 1, speed: 0.6, shut: 0.4 },
  hostile: { bristle: 1, jitter: 0.3, speed: 1.3, shut: 0.9 },
};

const TAU = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);
const wobble = (seed, t) => 0.5 + 0.5 * Math.sin(seed * 12.9898 + t);   // cheap, repeatable unevenness
const dark = () => new THREE.MeshStandardMaterial({ color: 0x0c1412, roughness: 0.35, metalness: 0.65 });
const lit = () => new THREE.MeshStandardMaterial({ color: 0x101816, roughness: 0.4, metalness: 0.3, emissive: 0xffffff, emissiveIntensity: 0.9 });

// ---------- the eye ----------
function makeEye() {
  const group = new THREE.Group();
  const glow = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const spineSkin = lit();
  const body = new THREE.Mesh(new THREE.SphereGeometry(1.15, 48, 32), dark());
  group.add(body);

  const eye = new THREE.Group();                       // turns to follow the visitor
  const iris = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.62, 48), glow);
  const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.25, 32), glow);
  iris.position.z = 1.16; pupil.position.z = 1.17;
  eye.add(iris, pupil);
  group.add(eye);

  const spineShape = new THREE.ConeGeometry(0.055, 1, 6);
  spineShape.translate(0, 0.5, 0);
  const spines = [];
  for (let i = 0; i < 90; i++) {                        // spread evenly over the orb, leaving the face clear
    const y = 1 - (i / 89) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996;
    const dir = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    if (dir.z > 0.62) continue;
    const spine = new THREE.Mesh(spineShape, spineSkin);
    spine.position.copy(dir).multiplyScalar(1.1);
    spine.quaternion.setFromUnitVectors(UP, dir);
    group.add(spine);
    spines.push(spine);
  }
  const halo = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.014, 8, 120), glow);
  group.add(halo);

  return {
    group,
    update({ t, look, colour, gazeX, gazeY, speak, think }) {
      glow.color.copy(colour);
      spineSkin.emissive.copy(colour);
      eye.rotation.y = gazeX * 0.55;
      eye.rotation.x = gazeY * 0.4;
      pupil.scale.set(1 - look.shut * 0.72, 1 + look.shut * 0.45, 1);
      spines.forEach((spine, i) => {
        const uneven = wobble(i, t * (0.8 + look.jitter * 5));
        spine.scale.y = 0.16 + look.bristle * (0.55 + uneven * 0.95) + think * 0.25 * wobble(i, t * 9);
      });
      halo.rotation.set(t * look.speed * 0.7, t * look.speed, 0);
      body.scale.setScalar(1 + speak * 0.05 * Math.sin(t * 24));
      group.rotation.y = Math.sin(t * 0.3) * 0.18;
    },
  };
}

// ---------- the crystal ----------
function makeCrystal() {
  const group = new THREE.Group();
  const facet = new THREE.MeshStandardMaterial({ color: 0x101a1c, roughness: 0.15, metalness: 0.75, flatShading: true, emissive: 0xffffff, emissiveIntensity: 0.34 });
  const edge = new THREE.LineBasicMaterial({ color: 0xffffff });
  const outline = shape => new THREE.LineSegments(new THREE.EdgesGeometry(shape), edge);

  const coreShape = new THREE.IcosahedronGeometry(1.05, 0);
  const core = new THREE.Mesh(coreShape, facet);
  core.add(outline(coreShape));
  group.add(core);

  const shardShape = new THREE.OctahedronGeometry(0.2, 0);
  shardShape.scale(0.55, 2.1, 0.55);
  const shards = [];
  for (let i = 0; i < 18; i++) {
    const shard = new THREE.Mesh(shardShape, facet);
    shard.add(outline(shardShape));
    group.add(shard);
    shards.push({ shard, ring: i % 2, slot: Math.floor(i / 2) });
  }
  const out = new THREE.Vector3(), aim = new THREE.Vector3();

  return {
    group,
    update({ t, look, colour, speak, think }) {
      facet.emissive.copy(colour);
      edge.color.copy(colour);
      core.rotation.set(t * look.speed * 0.6, t * look.speed, 0);
      core.scale.setScalar(1 + speak * 0.08 * Math.sin(t * 24) + think * 0.06 * Math.sin(t * 10));
      shards.forEach(({ shard, ring, slot }, i) => {
        // calm: two tidy rings. unsure: the rings break up. hostile: every shard turns outward.
        const angle = (slot / 9) * TAU + t * look.speed * (ring ? -0.7 : 1);
        const scatter = look.jitter * (wobble(i, t * 2.3) - 0.5);
        const radius = 1.95 + ring * 0.5 + look.bristle * 0.8 + scatter * 1.1;
        const tilt = ring ? 0.5 : -0.35;
        out.set(Math.cos(angle), Math.sin(angle * 2 + i) * 0.12 + scatter * 0.9, Math.sin(angle));
        out.applyAxisAngle(new THREE.Vector3(1, 0, 0), tilt).normalize();
        shard.position.copy(out).multiplyScalar(radius);
        aim.copy(UP).lerp(out, Math.min(1, look.bristle * 1.2)).normalize();
        shard.quaternion.setFromUnitVectors(UP, aim);
        shard.rotateY(t * (0.4 + look.jitter * 3) + i);
        shard.scale.setScalar(1 + look.bristle * 0.45);
      });
    },
  };
}

// ---------- the bloom ----------
function makeBloom() {
  const group = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0x121a18, roughness: 0.5, metalness: 0.1, emissive: 0xffffff, emissiveIntensity: 0.3, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
  const glow = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const bell = new THREE.Mesh(new THREE.SphereGeometry(1.15, 40, 20, 0, TAU, 0, Math.PI * 0.55), skin);
  bell.position.y = 0.2;
  const heart = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 16), glow);
  heart.position.y = 0.35;
  group.add(bell, heart);

  const petalShape = new THREE.SphereGeometry(1, 16, 12);
  petalShape.scale(0.34, 0.85, 0.1);
  petalShape.translate(0, -0.8, 0);                     // hinged at its top edge
  const petals = [];
  for (let i = 0; i < 8; i++) {
    const hinge = new THREE.Group();
    hinge.position.set(Math.cos((i / 8) * TAU) * 1.02, 0.02, Math.sin((i / 8) * TAU) * 1.02);
    hinge.rotation.y = -(i / 8) * TAU + Math.PI / 2;
    const petal = new THREE.Mesh(petalShape, skin);
    hinge.add(petal);
    group.add(hinge);
    petals.push(petal);
  }

  const beadShape = new THREE.SphereGeometry(1, 10, 8);
  const strands = [];
  for (let s = 0; s < 9; s++) {
    const beads = [];
    for (let b = 0; b < 13; b++) {
      const bead = new THREE.Mesh(beadShape, glow);
      bead.scale.setScalar(0.085 * (1 - b / 16));
      group.add(bead);
      beads.push(bead);
    }
    strands.push(beads);
  }

  return {
    group,
    update({ t, look, colour, speak, think }) {
      skin.emissive.copy(colour);
      glow.color.copy(colour);
      const breath = 1 + 0.05 * Math.sin(t * 1.5) + speak * 0.05 * Math.sin(t * 24);
      bell.scale.set(breath * (1 - look.shut * 0.3), 1 + look.shut * 0.3, breath * (1 - look.shut * 0.3));
      heart.scale.setScalar(1 + think * 0.5 * (0.5 + 0.5 * Math.sin(t * 10)) + speak * 0.3);
      petals.forEach((petal, i) => {
        // open like a flower when calm, clamped shut when hostile, fluttering when unsure
        const open = 1.05 * (1 - look.shut) - 0.15;
        petal.rotation.z = open + Math.sin(t * (1.2 + look.jitter * 6) + i) * (0.08 + look.jitter * 0.22);
      });
      strands.forEach((beads, s) => {
        const a = (s / strands.length) * TAU;
        beads.forEach((bead, b) => {
          const along = b / (beads.length - 1);
          const sway = Math.sin(t * (1.1 + look.jitter * 4) + along * 3 + s) * (0.1 + along * 0.4) * (1 - look.bristle * 0.7);
          const reach = 0.5 + along * (0.25 + look.bristle * 2.2);        // hostile: tendrils whip outward and stiffen
          bead.position.set(
            Math.cos(a) * reach + sway * Math.sin(a),
            -0.1 - along * 2.5 * (1 - look.bristle * 0.45),
            Math.sin(a) * reach + sway * Math.cos(a));
        });
      });
      group.rotation.y = t * look.speed * 0.5;
    },
  };
}

const FORMS = { eye: makeEye, crystal: makeCrystal, bloom: makeBloom };

// ---------- the space they appear in ----------
export function createSpace(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x060a09);
  scene.fog = new THREE.FogExp2(0x060a09, 0.05);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 150);
  const DISTANCE = 12;
  camera.position.set(0, 0, DISTANCE);

  scene.add(new THREE.HemisphereLight(0x9fc4b6, 0x070b0a, 0.55));
  const rim = new THREE.DirectionalLight(0xcfe6ff, 1.3);
  rim.position.set(-7, 9, -5);
  scene.add(rim);
  const moodLight = new THREE.PointLight(0xffffff, 16, 26, 1.8);   // the alien lights the room in its colour
  scene.add(moodLight);

  // Everything that travels with the alien: the creature, and the floor it hangs above.
  const stage = new THREE.Group();
  scene.add(stage);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 72), new THREE.MeshStandardMaterial({ color: 0x0a0f0e, roughness: 0.96, metalness: 0 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -3.1;
  stage.add(floor);
  const ringSkin = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, side: THREE.DoubleSide });
  for (const r of [2.6, 4.4, 7.5, 12, 19]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.035, 96), ringSkin);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -3.09;
    stage.add(ring);
  }
  const pillarSkin = new THREE.MeshStandardMaterial({ color: 0x0e1514, roughness: 0.8 });
  for (let i = 0; i < 12; i++) {                         // two rows of standing stones receding behind it, for depth
    const side = i % 2 ? 1 : -1, back = Math.floor(i / 2);
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.8, 18, 0.8), pillarSkin);
    pillar.position.set(side * (5.2 + back * 1.5), 5.5, -3.5 - back * 4.2);
    stage.add(pillar);
  }

  // a soft glow in the air behind it
  const haze = document.createElement("canvas");
  haze.width = haze.height = 256;
  const paint = haze.getContext("2d"), fade = paint.createRadialGradient(128, 128, 0, 128, 128, 128);
  fade.addColorStop(0, "rgba(255,255,255,.55)"); fade.addColorStop(0.4, "rgba(255,255,255,.16)"); fade.addColorStop(1, "rgba(255,255,255,0)");
  paint.fillStyle = fade; paint.fillRect(0, 0, 256, 256);
  const glowSkin = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(haze), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5, fog: false });
  const glow = new THREE.Sprite(glowSkin);
  glow.scale.set(13, 13, 1);
  glow.position.set(0, 0, -2.5);
  stage.add(glow);
  const specks = new Float32Array(360 * 3);
  for (let i = 0; i < specks.length; i += 3) {
    specks[i] = (Math.random() - 0.5) * 30; specks[i + 1] = Math.random() * 14 - 3; specks[i + 2] = Math.random() * 30 - 22;
  }
  const dustShape = new THREE.BufferGeometry();
  dustShape.setAttribute("position", new THREE.BufferAttribute(specks, 3));
  const dust = new THREE.Points(dustShape, new THREE.PointsMaterial({ color: 0xbfe0d4, size: 0.04, transparent: true, opacity: 0.5, depthWrite: false }));
  scene.add(dust);

  const holder = new THREE.Group();                     // the creature itself, nudged when it reacts
  stage.add(holder);

  const state = {
    alien: null, mood: "idle", idle: [184, 245, 216],
    gazeX: 0, gazeY: 0, thinking: false, speakUntil: 0,
    mode: "far", anchor: null, fit: 1, lurch: 0,
  };
  const look = { ...LOOKS.idle };
  const colour = new THREE.Color();
  const goal = new THREE.Color();
  let gx = 0, gy = 0, think = 0, previous = 0;
  const place = { x: 2.2, y: 0.4, z: -7, scale: 1 };    // where the stage is heading

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  function frame(ms) {
    requestAnimationFrame(frame);
    const t = ms / 1000, dt = Math.min(0.1, t - previous);
    previous = t;
    const ease = rate => 1 - Math.exp(-rate * dt);

    // Where on screen the alien belongs: over the element it is anchored to, or held back in the dark.
    const halfH = Math.tan((camera.fov * Math.PI) / 360) * DISTANCE, halfW = halfH * camera.aspect;
    if (state.mode === "anchored" && state.anchor && state.anchor.clientHeight) {
      const box = state.anchor.getBoundingClientRect();
      place.x = (((box.left + box.width / 2) / innerWidth) * 2 - 1) * halfW;
      place.y = (1 - ((box.top + box.height / 2) / innerHeight) * 2) * halfH;
      place.z = 0;
      place.scale = Math.min((box.height / innerHeight) * 2 * halfH / 5, (box.width / innerWidth) * 2 * halfW / 5) * state.fit;
    } else if (state.mode === "far") {
      place.x = halfW * 1.85; place.y = -halfH * 0.66; place.z = -9; place.scale = 0.7;   // small, in the gap below the welcome steps
    } else {
      place.x = halfW * 0.5; place.y = 0; place.z = -60; place.scale = 1;      // out of sight
    }
    stage.position.x += (place.x - stage.position.x) * ease(3);
    stage.position.y += (place.y - stage.position.y) * ease(3);
    stage.position.z += (place.z - stage.position.z) * ease(2.2);
    stage.scale.setScalar(stage.scale.x + (place.scale - stage.scale.x) * ease(3));

    const target = LOOKS[state.mood];
    for (const k in look) look[k] += (target[k] - look[k]) * ease(3);
    const rgb = state.mood === "idle" ? state.idle : MOOD_COLOURS[state.mood];
    goal.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.SRGBColorSpace);
    colour.lerp(goal, ease(3.5));
    gx += (state.gazeX - gx) * ease(5); gy += (state.gazeY - gy) * ease(5);
    think += ((state.thinking ? 1 : 0) - think) * ease(5);
    state.lurch *= Math.exp(-1.6 * dt);                    // a reaction: it comes closer, or pulls away

    if (state.alien) {
      holder.position.set(
        (wobble(1, t * 17) - 0.5) * look.jitter * 0.12,
        Math.sin(t * 0.8) * 0.16 + (wobble(2, t * 19) - 0.5) * look.jitter * 0.12,
        state.lurch);
      state.alien.update({ t, dt, look, colour, gazeX: gx, gazeY: gy, speak: ms < state.speakUntil ? 1 : 0, think });
    }
    moodLight.color.copy(colour);
    moodLight.position.copy(stage.position).add(new THREE.Vector3(0, 0.6 * stage.scale.x, 2.2 * stage.scale.x));
    moodLight.intensity = (state.mode === "far" ? 7 : 16) + think * 12 + (ms < state.speakUntil ? 5 * Math.sin(t * 24) : 0);
    ringSkin.color.copy(colour);
    glowSkin.color.copy(colour);
    glowSkin.opacity = (state.mode === "far" ? 0.2 : 0.42) + think * 0.2;
    dust.position.set(Math.sin(t * 0.1) * 0.8, (t * 0.02) % 1, 0);
    camera.position.x = Math.sin(t * 0.21) * 0.18;
    camera.position.y = Math.sin(t * 0.27) * 0.08;
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);

  return {
    // form: eye | crystal | bloom. idle: the colour it has before it has judged anything.
    setAlien(form, idle) {
      if (state.alien) holder.remove(state.alien.group);
      state.alien = FORMS[form]();
      state.idle = idle;
      holder.add(state.alien.group);
    },
    setMood(mood) { state.mood = mood; },
    // x and y from 0 to 1 across the camera image, already mirrored for the visitor
    lookAt(x, y) { state.gazeX = (x - 0.5) * 2; state.gazeY = (y - 0.5) * 2; },
    speak(ms) { state.speakUntil = performance.now() + ms; },
    think(on) { state.thinking = on; },
    react(tone) { state.lurch = tone === "friendly" ? 1.6 : tone === "hostile" ? -2.6 : 0.3; },
    // "anchored": centred on `element`, at `fit` times the size that fills it. "far": waiting in the dark.
    place(mode, element = null, fit = 1) { state.mode = mode; state.anchor = element; state.fit = fit; },
  };
}
