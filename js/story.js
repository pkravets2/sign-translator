// The script: the aliens, what they say, and how each one reads people.
// Edit here to change what an alien says or how it judges a behaviour.

// What it says before each response. This is only ever shown in the alien's own
// writing: nobody on screen translates it, so the visitor has to respond blind.
export const EXCHANGES = [
  { asks: "WHAT ARE YOU" },
  { asks: "WHY ARE YOU HERE" },
  { asks: "IF WE STAY WHAT WILL YOU DO" },
];

// The behaviours every alien can see, in the order they are shown to the visitor.
export const BEHAVIOURS = [
  { id: "wave", label: "Wave", a: "a wave" },
  { id: "palm", label: "Open hand", a: "an open hand" },
  { id: "handsUp", label: "Hands up", a: "both hands raised" },
  { id: "thumb", label: "Thumbs up", a: "a thumbs up" },
  { id: "fist", label: "Fist", a: "a fist" },
  { id: "smile", label: "Smile", a: "a smile" },
  { id: "frown", label: "Frown", a: "a frown" },
  { id: "shake", label: "Shake head", a: "a head shake" },
  { id: "still", label: "Stay still", a: "stillness" },
];

// The aliens. They all see the same nine behaviours, but each learned what they
// mean from a different, narrow set of examples, so each reads them differently.
//   form:   which 3D body it has (js/space.js)       eye | crystal | bloom
//   script: which hand it writes in (js/glyphs.js)   angular | tally | curl
//   voice:  how it sounds (js/sound.js)
//   idle:   its colour before it has judged anything
//   rules:  for each behaviour, what it takes it to mean
//           tone: friendly | uncertain | hostile, with how much trust or threat it adds
//           fair: true where its reading is what a person would ordinarily mean.
//                 Those are stamped "Understood" on the result. An uncertain one is
//                 stamped "Unsure", and everything else "Misread".
export const ALIENS = [
  {
    id: "watcher",
    name: "The Watcher",
    learned: "It learned about Earth by watching predators. To it, every movement is a threat or a surrender.",
    form: "eye", script: "angular", idle: [184, 245, 216],
    voice: { pitch: 1, wave: "triangle", gap: 85 },
    opening: "WE HAVE WATCHED YOUR WORLD",
    rules: {
      wave: { reads: "A limb shaken at it: a warning to keep away.", reply: "YOU WARN ME AWAY", tone: "hostile", threat: 2 },
      palm: { reads: "An empty hand: you carry no weapon.", reply: "YOUR HAND IS EMPTY. GOOD", tone: "friendly", trust: 2, fair: true },
      handsUp: { reads: "You made yourself larger: a challenge.", reply: "YOU MAKE YOURSELF LARGE", tone: "hostile", threat: 3 },
      thumb: { reads: "One digit raised: it does not know this.", reply: "ONE. ONE WHAT", tone: "uncertain" },
      fist: { reads: "A closed hand: something is hidden inside.", reply: "YOU HIDE SOMETHING", tone: "hostile", threat: 2 },
      smile: { reads: "Teeth shown: a threat display.", reply: "YOU SHOW ME YOUR TEETH", tone: "hostile", threat: 2 },
      frown: { reads: "A lowered, quiet face: respect.", reply: "YOU ARE SERIOUS. I RESPECT THIS", tone: "friendly", trust: 2 },
      shake: { reads: "A head turning side to side: looking for a way out?", reply: "YOU LOOK FOR A WAY OUT", tone: "uncertain" },
      still: { reads: "No movement: you are listening.", reply: "YOU ARE STILL. YOU LISTEN", tone: "friendly", trust: 1, fair: true },
    },
  },
  {
    id: "counter",
    name: "The Counter",
    learned: "It learned about humans from numbers. All it knows how to do is count and measure.",
    form: "crystal", script: "tally", idle: [170, 216, 255],
    voice: { pitch: 1.7, wave: "square", gap: 60 },
    opening: "WE HAVE COUNTED YOUR WORLD",
    rules: {
      wave: { reads: "A hand that will not hold still: it cannot be counted.", reply: "HOLD STILL. I CANNOT COUNT YOU", tone: "uncertain" },
      palm: { reads: "Five digits shown: you offer five.", reply: "FIVE. A FAIR OFFER", tone: "friendly", trust: 2 },
      handsUp: { reads: "Ten digits shown: you ask for too much.", reply: "TEN. TOO MANY", tone: "hostile", threat: 2 },
      thumb: { reads: "One digit shown: you offer one.", reply: "ONE. A SMALL OFFER", tone: "friendly", trust: 1 },
      fist: { reads: "No digits shown: you offer nothing.", reply: "ZERO. YOU OFFER NOTHING", tone: "hostile", threat: 2 },
      smile: { reads: "Your face got wider: the measurement is spoiled.", reply: "YOUR FACE CHANGED SIZE", tone: "uncertain" },
      frown: { reads: "A small change in the brow: within tolerance.", reply: "A SMALL CHANGE. ACCEPTED", tone: "friendly", trust: 1 },
      shake: { reads: "Left, then right: the sum is zero.", reply: "LEFT AND RIGHT. THE SUM IS ZERO", tone: "uncertain" },
      still: { reads: "Nothing changed: a perfect reading.", reply: "NO CHANGE. A PERFECT READING", tone: "friendly", trust: 2 },
    },
  },
  {
    id: "gardener",
    name: "The Gardener",
    learned: "It learned about living things from plants. To it, open means healthy and closed means dying.",
    form: "bloom", script: "curl", idle: [226, 184, 255],
    voice: { pitch: 0.62, wave: "sine", gap: 125 },
    opening: "WE HAVE TENDED MANY WORLDS",
    rules: {
      wave: { reads: "A limb tossed about, as if by wind: you have no roots.", reply: "THE WIND MOVES YOU", tone: "uncertain" },
      palm: { reads: "An open leaf: you are healthy.", reply: "YOUR LEAF IS OPEN. YOU ARE WELL", tone: "friendly", trust: 2 },
      handsUp: { reads: "Reaching for the light: you are growing.", reply: "YOU REACH FOR THE LIGHT", tone: "friendly", trust: 2 },
      thumb: { reads: "A single new shoot: a small sign of life.", reply: "ONE NEW SHOOT", tone: "friendly", trust: 1 },
      fist: { reads: "A bud shut tight: something is wrong with you.", reply: "YOU CLOSE UP. YOU ARE SICK", tone: "hostile", threat: 2 },
      smile: { reads: "A split across the fruit: you are rotting.", reply: "YOUR SKIN SPLITS", tone: "hostile", threat: 2 },
      frown: { reads: "Drooping: you need water.", reply: "YOU DROOP. YOU ARE DRY", tone: "uncertain" },
      shake: { reads: "Shaking off rain: it cannot tell why.", reply: "YOU SHAKE OFF THE RAIN", tone: "uncertain" },
      still: { reads: "Rooted and calm: you thrive.", reply: "YOU ARE ROOTED. GOOD", tone: "friendly", trust: 2, fair: true },
    },
  },
];

export const VERDICTS = {
  peace: {
    title: "Peaceful Contact",
    line: "It understood that you meant no harm.",
    alien: "YOU ARE WELCOME HERE",
  },
  false: {
    title: "False Understanding",
    line: "It trusts you, but it never understood you.",
    alien: "YOU ARE WELCOME HERE",
  },
  failure: {
    title: "Communication Failure",
    line: "It could not work out what you are.",
    alien: "WE DO NOT UNDERSTAND YOU",
  },
  hostile: {
    title: "Hostility",
    line: "It decided that you are a threat.",
    alien: "YOU ARE A DANGER TO US",
  },
};
