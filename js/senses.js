// The alien's eyes: camera, hand and face tracking, and naming what the visitor is doing.
// This file only RECOGNISES behaviour. What a behaviour means is decided in mind.js.
// Everything runs in the browser. No video leaves the device and none is stored.
import { FilesetResolver, HandLandmarker, FaceLandmarker, DrawingUtils }
  from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs";
import { handShape, Oscillation } from "./shapes.js";

const WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";
const HAND_MODEL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const FACE_MODEL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

export class Senses {
  constructor(video, canvas) {
    this.video = video; this.canvas = canvas; this.ctx = canvas.getContext("2d");
    this.onFrame = () => {};
    this.ink = "#b8f5d8";
    this.lastTime = -1;
    this.handSway = new Oscillation(0.035, 1200);
    this.headTurn = new Oscillation(0.07, 1500);
    this.wavingUntil = 0;
    this.shakingUntil = 0;
  }

  async start() {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 1280, height: 720, facingMode: "user" },
    });
    this.video.srcObject = stream;
    await this.video.play();
    const fileset = await FilesetResolver.forVisionTasks(WASM);
    [this.hands, this.faces] = await Promise.all([
      HandLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: HAND_MODEL, delegate: "GPU" },
        runningMode: "VIDEO", numHands: 2,
      }),
      FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: FACE_MODEL, delegate: "GPU" },
        runningMode: "VIDEO", numFaces: 1, outputFaceBlendshapes: true,
      }),
    ]);
    this.draw = new DrawingUtils(this.ctx);
    const loop = () => { requestAnimationFrame(loop); this.tick(); };
    loop();
  }

  tick() {
    const v = this.video;
    if (v.currentTime === this.lastTime || !v.videoWidth) return;
    this.lastTime = v.currentTime;
    const now = performance.now();
    const W = v.videoWidth, H = v.videoHeight;
    if (this.canvas.width !== W) { this.canvas.width = W; this.canvas.height = H; }
    this.ctx.clearRect(0, 0, W, H);

    // ---- face
    let face = null, faceDoing = null;
    const f = this.faces.detectForVideo(v, now);
    if (f.faceLandmarks.length && f.faceBlendshapes?.length) {
      const lm = f.faceLandmarks[0];
      const style = { color: this.ink, lineWidth: 2 };
      for (const set of [FaceLandmarker.FACE_LANDMARKS_LEFT_EYE, FaceLandmarker.FACE_LANDMARKS_RIGHT_EYE,
                         FaceLandmarker.FACE_LANDMARKS_LEFT_EYEBROW, FaceLandmarker.FACE_LANDMARKS_RIGHT_EYEBROW,
                         FaceLandmarker.FACE_LANDMARKS_LIPS, FaceLandmarker.FACE_LANDMARKS_FACE_OVAL]) {
        this.draw.drawConnectors(lm, set, style);
      }
      const s = Object.fromEntries(f.faceBlendshapes[0].categories.map(c => [c.categoryName, c.score]));
      const avg = (a, b) => ((s[a] || 0) + (s[b] || 0)) / 2;
      const width = Math.hypot(lm[454].x - lm[234].x, lm[454].y - lm[234].y) || 1;
      const turn = (lm[1].x - (lm[234].x + lm[454].x) / 2) / width;
      if (this.headTurn.push(turn, now)) this.shakingUntil = now + 900;
      face = { x: lm[1].x, y: lm[1].y };
      faceDoing = now < this.shakingUntil ? "shake"
        : avg("mouthSmileLeft", "mouthSmileRight") > 0.5 ? "smile"
        : avg("mouthFrownLeft", "mouthFrownRight") > 0.35 || avg("browDownLeft", "browDownRight") > 0.55 ? "frown"
        : null;
    } else {
      this.headTurn.reset();
    }

    // ---- hands
    let handDoing = null;
    const h = this.hands.detectForVideo(v, now);
    for (const lm of h.landmarks) {
      this.draw.drawConnectors(lm, HandLandmarker.HAND_CONNECTIONS, { color: this.ink, lineWidth: 3 });
      this.draw.drawLandmarks(lm, { color: this.ink, fillColor: this.ink, radius: 4 });
    }
    if (h.landmarks.length) {
      const shapes = h.landmarks.map(lm => handShape(lm, W, H));
      const raisedLine = face ? face.y : 0.45;               // above the nose counts as raised
      const bothUp = h.landmarks.length === 2 && h.landmarks.every(lm => lm[0].y < raisedLine);
      const open = h.landmarks[shapes.indexOf("open")];
      if (open && this.handSway.push(open[9].x, now)) this.wavingUntil = now + 900;
      if (!open) this.handSway.reset();
      handDoing = bothUp ? "handsUp"
        : open && now < this.wavingUntil ? "wave"
        : shapes.includes("thumb") ? "thumb"
        : shapes.includes("fist") ? "fist"
        : open ? "palm"
        : null;
    } else {
      this.handSway.reset();
    }

    // Hands speak louder than the face: someone waving is usually smiling too.
    this.onFrame({
      now, face, present: !!face || h.landmarks.length > 0,
      doing: h.landmarks.length ? handDoing : faceDoing,
      busy: h.landmarks.length > 0 && !handDoing,   // a hand is up but not in a shape it knows
    });
  }

  // A small mirrored still of the camera with the tracking lines, kept in memory only.
  snapshot(width = 320) {
    const v = this.video;
    if (!v.videoWidth) return null;
    const c = document.createElement("canvas");
    c.width = width; c.height = Math.round(width * v.videoHeight / v.videoWidth);
    const x = c.getContext("2d");
    x.translate(c.width, 0); x.scale(-1, 1);
    x.drawImage(v, 0, 0, c.width, c.height);
    x.drawImage(this.canvas, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.7);
  }
}
