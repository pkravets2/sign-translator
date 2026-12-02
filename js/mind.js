// The alien's mind: the interpretation layer.
//
// The camera code only reports WHAT the visitor did (a wave, a smile). This file
// decides what an alien thinks that MEANS, using that alien's own rules from
// story.js. The meanings are fiction. Each alien learned them from a narrow set of
// examples, the way a model learns from its training data, and applies them to
// people whether they fit or not.

export const newMind = () => ({ trust: 0, threat: 0 });

// How the alien currently feels about the visitor.
export function mood(mind) {
  const score = mind.trust - mind.threat;
  return score >= 2 ? "friendly" : score <= -2 ? "hostile" : "uncertain";
}

// Read one behaviour by one alien's rules. Anything it is unsure about gets pulled
// toward what it already believes, so early judgments colour later ones.
export function interpret(behaviour, mind, rules) {
  const rule = rules[behaviour];
  const before = mood(mind);
  let tone = rule.tone, trust = rule.trust || 0, threat = rule.threat || 0;
  let swayed = null;
  if (tone === "uncertain" && before !== "uncertain") {
    tone = before;
    swayed = before;
    if (before === "hostile") threat = 1; else trust = 1;
  }
  mind.trust += trust;
  mind.threat += threat;
  return { behaviour, reads: rule.reads, reply: rule.reply, tone, swayed, moodAfter: mood(mind) };
}

// Did the alien take it the way the visitor meant it?
const MATCH = { friendly: "friendly", neutral: "uncertain", guarded: "hostile" };
export const understood = (intentTone, readTone) => MATCH[intentTone] === readTone;

// The final verdict. Trust and threat decide between welcome, rejection and
// confusion. A welcome it reached without understanding the visitor is a false one.
export function verdict(mind, exchanges) {
  const score = mind.trust - mind.threat;
  if (score <= -3) return "hostile";
  if (score < 3) return "failure";
  const right = exchanges.filter(e => e.understood).length;
  return right * 2 > exchanges.length ? "peace" : "false";
}

// The same visit, replayed in front of a different alien: same intentions,
// same behaviours, that alien's rules.
export function replay(alien, log) {
  const mind = newMind();
  const readings = log.map(entry => {
    const reading = interpret(entry.behaviour, mind, alien.rules);
    return { ...reading, understood: understood(entry.intent.tone, reading.tone) };
  });
  return { alien, readings, verdict: verdict(mind, readings) };
}
